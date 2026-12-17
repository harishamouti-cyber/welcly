/**
 * Ordered chat providers. A missing key is skipped. A 429, timeout, or
 * upstream error falls through to the next configured provider.
 *
 * Order: Token Router, Azure OpenAI, OrcaRouter, AgentRouter, Gemini, Groq,
 * OpenRouter.
 */

import { logEvent, sendOpsAlert } from "./log";

export type ModelTier = "light" | "strong";
export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ProviderId =
  | "tokenrouter"
  | "llm"
  | "azure"
  | "orcarouter"
  | "agentrouter"
  | "gemini"
  | "groq"
  | "openrouter";

type FetchLike = typeof fetch;
let fetchImpl: FetchLike = ((input, init) =>
  fetch(input, init)) as FetchLike;

/** Tests inject a fake fetch. Pass null to restore the real one. */
export function setProviderFetch(next: FetchLike | null) {
  fetchImpl = next || (((input, init) => fetch(input, init)) as FetchLike);
}

export function shouldFallback(status: number | null) {
  if (status == null) return true;
  if (status === 401 || status === 403 || status >= 500) return true;
  return (
    status === 400 ||
    status === 402 ||
    status === 404 ||
    status === 408 ||
    status === 409 ||
    status === 422 ||
    status === 425 ||
    status === 429
  );
}

function env(name: string) {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : "";
}

function azureDeployment(tier: ModelTier) {
  if (tier === "light" && env("AZURE_OPENAI_DEPLOYMENT_LIGHT"))
    return env("AZURE_OPENAI_DEPLOYMENT_LIGHT");
  return env("AZURE_OPENAI_DEPLOYMENT");
}

export function azureChatConfigured() {
  return Boolean(
    env("AZURE_OPENAI_ENDPOINT") &&
      env("AZURE_OPENAI_API_KEY") &&
      env("AZURE_OPENAI_DEPLOYMENT"),
  );
}

type Provider = {
  id: ProviderId;
  complete: (opts: CompleteOpts) => Promise<string>;
};

type CompleteOpts = {
  tier: ModelTier;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  /** Receives the reply as it is written, on providers that can stream. Others reply once. */
  onText?: (delta: string) => void;
  /** Called when a provider fails after it began streaming and the next one starts over. */
  onReset?: () => void;
  /** Ask DeepSeek on Token Router to answer without its thinking step (short, simple tasks). */
  noThinking?: boolean;
};

export function configuredProviders(): ProviderId[] {
  return buildProviders().map((provider) => provider.id);
}

export function hasChatModel() {
  return configuredProviders().length > 0;
}

function modelFor(tier: ModelTier, strongName: string, lightName: string, strongDefault: string, lightDefault: string) {
  if (tier === "light") return env(lightName) || lightDefault;
  return env(strongName) || strongDefault;
}

const DEFAULT_TIMEOUT_MS = 20000;
/** Reasoning models on Token Router need more time and token headroom than standard chat models. */
const TOKENROUTER_TIMEOUT_MS = 45000;
/**
 * The free Token Router model is sometimes slow to start. If its first words have not arrived
 * by then (6s, or 12s for a thinking model like DeepSeek), the next provider (Groq) answers
 * instead; once words are flowing, it may take up to TOKENROUTER_TIMEOUT_MS in total.
 * WELCLY_PRIMARY_FIRST_WORDS_MS overrides.
 */
function primaryFirstWordsMs(model = "") {
  const raw = Number(process.env.WELCLY_PRIMARY_FIRST_WORDS_MS);
  if (Number.isFinite(raw) && raw >= 2000) return raw;
  // Thinking models (DeepSeek) take a while to start; GLM normally starts in about a second.
  return /deepseek/i.test(model) ? 12000 : 6000;
}
// Shop answers are 1 to 3 sentences plus short quotes: 600 is plenty, and caps runaway replies.
const TOKENROUTER_MAX_TOKENS = 600;

async function openAiCompatible(
  id: ProviderId,
  base: string,
  key: string,
  model: string,
  opts: CompleteOpts,
  extraHeaders: Record<string, string> = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  firstWordsMs = timeoutMs,
) {
  // Two deadlines: the whole reply (timeoutMs), and its first words (firstWordsMs). A provider
  // that has not started answering by the second one is given up, so the next one can answer.
  const slow = new AbortController();
  const first =
    firstWordsMs < timeoutMs
      ? setTimeout(() => slow.abort(new Error(`${id} slow to start`)), firstWordsMs)
      : undefined;
  const started = () => clearTimeout(first);
  const signal = AbortSignal.any([AbortSignal.timeout(timeoutMs), slow.signal]);
  try {
    return await openAiCompatibleCall(id, base, key, model, opts, extraHeaders, signal, started);
  } catch (error) {
    // Slow to start is not broken: mark it 408 so it waits at the back only briefly.
    if (slow.signal.aborted) throw Object.assign(new Error(`${id} slow to start`), { status: 408 });
    throw error;
  } finally {
    clearTimeout(first);
  }
}

async function openAiCompatibleCall(
  id: ProviderId,
  base: string,
  key: string,
  model: string,
  opts: CompleteOpts,
  extraHeaders: Record<string, string>,
  signal: AbortSignal,
  started: () => void,
) {
  const response = await fetchImpl(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: opts.temperature ?? 0,
      max_tokens: opts.maxTokens ?? 700,
      response_format: opts.json ? { type: "json_object" } : undefined,
      messages: opts.messages,
      stream: opts.onText ? true : undefined,
      // Only DeepSeek understands this; GLM and other models reject the whole request (400).
      ...(opts.noThinking && /deepseek/i.test(model) ? { thinking: { type: "disabled" } } : {}),
      // Groq's gpt-oss models think before answering; short shop answers need little of it, and
      // "low" cuts the wait. GROQ_REASONING_EFFORT overrides (low, medium, high).
      ...(id === "groq" && /gpt-oss/i.test(model) ? { reasoning_effort: groqReasoningEffort() } : {}),
    }),
  });
  if (!response.ok) {
    const error = new Error(`${id} ${response.status}`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  if (opts.onText && response.body && /event-stream/i.test(response.headers.get("content-type") || "")) {
    return readSse(id, response.body, (piece) => {
      started();
      opts.onText!(piece);
    });
  }
  // A whole (non-streamed) reply has arrived once its headers do.
  started();
  const json = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) {
    const error = new Error(`${id} empty`) as Error & { status?: number };
    error.status = 502;
    throw error;
  }
  return text;
}

/** Reads an OpenAI-style event stream, passing each piece of reply text on as it arrives. */
async function readSse(
  id: ProviderId,
  body: ReadableStream<Uint8Array>,
  onText: (delta: string) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  const take = (line: string) => {
    const data = line.replace(/^data:\s*/, "").trim();
    if (!data || data === "[DONE]") return;
    try {
      const json = JSON.parse(data) as { choices?: { delta?: { content?: string | null } }[] };
      const piece = json.choices?.[0]?.delta?.content;
      if (piece) {
        text += piece;
        onText(piece);
      }
    } catch {
      /* a keep-alive or comment line */
    }
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) if (line.startsWith("data:")) take(line);
  }
  if (buffer.startsWith("data:")) take(buffer);
  text = text.trim();
  if (!text) {
    const error = new Error(`${id} empty`) as Error & { status?: number };
    error.status = 502;
    throw error;
  }
  return text;
}

/**
 * Free GLM 5.3 Flash on Token Router. Override with TOKENROUTER_MODEL (and TOKENROUTER_LIGHT_MODEL).
 * Chosen 2026-12-15 on Welcly's 236 accuracy questions: as accurate as DeepSeek V4.1 Flash
 * (96.6–100% vs 95.1–98.6%, nothing made up) and about twice as fast (typical 1.6–1.9s vs
 * 2.9–3.2s, first words ~1.2s), because it doesn't think before answering.
 */
const TOKENROUTER_FREE_MODEL = "z-ai/glm-5.3-flash-free";

function tokenRouterModel(tier: ModelTier) {
  return modelFor(tier, "TOKENROUTER_MODEL", "TOKENROUTER_LIGHT_MODEL", TOKENROUTER_FREE_MODEL, TOKENROUTER_FREE_MODEL);
}

function buildProviders(): Provider[] {
  const list: Provider[] = [];

  const tokenRouter = env("TOKENROUTER_API_KEY");
  const tokenRouterBase = env("TOKENROUTER_BASE_URL") || "https://api.tokenrouter.com/v1";
  if (tokenRouter) {
    list.push({
      id: "tokenrouter",
      complete: (opts) =>
        openAiCompatible(
          "tokenrouter",
          tokenRouterBase,
          tokenRouter,
          tokenRouterModel(opts.tier),
          { ...opts, maxTokens: opts.maxTokens ?? TOKENROUTER_MAX_TOKENS },
          {},
          TOKENROUTER_TIMEOUT_MS,
          primaryFirstWordsMs(tokenRouterModel(opts.tier)),
        ),
    });
  }

  const llmKey = env("LLM_API_KEY");
  const llmBase = env("LLM_BASE_URL") || "https://api.tokenrouter.com/v1";
  const sameAsTokenRouter = Boolean(tokenRouter && llmKey === tokenRouter && llmBase === tokenRouterBase);
  if (llmKey && !sameAsTokenRouter) {
    const llmModel = env("LLM_MODEL") || TOKENROUTER_FREE_MODEL;
    const isTokenRouter = /tokenrouter\.com/i.test(llmBase) || /deepseek/i.test(llmModel);
    list.push({
      id: "llm",
      complete: (opts) =>
        openAiCompatible(
          "llm",
          llmBase,
          llmKey,
          modelFor(opts.tier, "LLM_MODEL", "LLM_LIGHT_MODEL", llmModel, llmModel),
          isTokenRouter ? { ...opts, maxTokens: opts.maxTokens ?? TOKENROUTER_MAX_TOKENS } : opts,
          {},
          isTokenRouter ? TOKENROUTER_TIMEOUT_MS : DEFAULT_TIMEOUT_MS,
          isTokenRouter ? primaryFirstWordsMs() : DEFAULT_TIMEOUT_MS,
        ),
    });
  }

  if (azureChatConfigured()) {
    list.push({
      id: "azure",
      complete: async (opts) => {
        const endpoint = env("AZURE_OPENAI_ENDPOINT").replace(/\/$/, "");
        const deployment = azureDeployment(opts.tier);
        const version = env("AZURE_OPENAI_API_VERSION") || "2024-10-21";
        const response = await fetchImpl(
          `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${version}`,
          {
            method: "POST",
            signal: AbortSignal.timeout(20000),
            headers: {
              "api-key": env("AZURE_OPENAI_API_KEY"),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              temperature: opts.temperature ?? 0,
              max_tokens: opts.maxTokens ?? 700,
              response_format: opts.json ? { type: "json_object" } : undefined,
              messages: opts.messages,
            }),
          },
        );
        if (!response.ok) {
          const error = new Error(`azure ${response.status}`) as Error & { status?: number };
          error.status = response.status;
          throw error;
        }
        const json = (await response.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (!text) throw Object.assign(new Error("azure empty"), { status: 502 });
        return text;
      },
    });
  }

  const orca = env("ORCAROUTER_API_KEY");
  if (orca) {
    list.push({
      id: "orcarouter",
      complete: (opts) =>
        openAiCompatible(
          "orcarouter",
          env("ORCAROUTER_BASE_URL") || "https://api.orcarouter.ai/v1",
          orca,
          modelFor(opts.tier, "ORCAROUTER_MODEL", "ORCAROUTER_LIGHT_MODEL", "gpt-4o-mini", "gpt-4o-mini"),
          opts,
        ),
    });
  }

  const agentKey = env("AGENTROUTER_API_KEY");
  const agentBase = env("AGENTROUTER_BASE_URL");
  if (agentKey && agentBase) {
    list.push({
      id: "agentrouter",
      complete: (opts) =>
        openAiCompatible(
          "agentrouter",
          agentBase,
          agentKey,
          modelFor(opts.tier, "AGENTROUTER_MODEL", "AGENTROUTER_LIGHT_MODEL", "gpt-4o-mini", "gpt-4o-mini"),
          opts,
        ),
    });
  }

  const gemini = env("GEMINI_API_KEY");
  if (gemini) {
    list.push({
      id: "gemini",
      complete: async (opts) => {
        const model = modelFor(
          opts.tier,
          "GEMINI_MODEL",
          "GEMINI_LIGHT_MODEL",
          "gemini-2.0-flash",
          "gemini-2.0-flash-lite",
        );
        const system = opts.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
        const contents = opts.messages
          .filter((m) => m.role !== "system")
          .map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          }));
        const response = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            signal: AbortSignal.timeout(20000),
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": gemini,
            },
            body: JSON.stringify({
              systemInstruction: system ? { parts: [{ text: system }] } : undefined,
              contents,
              generationConfig: {
                temperature: opts.temperature ?? 0,
                maxOutputTokens: opts.maxTokens ?? 700,
                responseMimeType: opts.json ? "application/json" : undefined,
              },
            }),
          },
        );
        if (!response.ok) {
          throw Object.assign(new Error(`gemini ${response.status}`), { status: response.status });
        }
        const json = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
        if (!text) throw Object.assign(new Error("gemini empty"), { status: 502 });
        return text;
      },
    });
  }

  const groq = env("GROQ_API_KEY");
  if (groq) {
    list.push({
      id: "groq",
      complete: (opts) =>
        openAiCompatible(
          "groq",
          "https://api.groq.com/openai/v1",
          groq,
          modelFor(
            opts.tier,
            "GROQ_MODEL",
            "GROQ_LIGHT_MODEL",
            // Current Groq models (checked 2026-12-06; Llama 3.x were retired). ~1s, JSON mode works.
            "openai/gpt-oss-120b",
            "openai/gpt-oss-20b",
          ),
          opts,
        ),
    });
  }

  const openrouter = env("OPENROUTER_API_KEY");
  if (openrouter) {
    list.push({
      id: "openrouter",
      complete: (opts) =>
        openAiCompatible(
          "openrouter",
          "https://openrouter.ai/api/v1",
          openrouter,
          modelFor(
            opts.tier,
            "OPENROUTER_MODEL",
            "OPENROUTER_LIGHT_MODEL",
            "openai/gpt-4o-mini",
            "openai/gpt-4o-mini",
          ),
          opts,
          { "X-Title": "Welcly" },
        ),
    });
  }

  // WELCLY_PRIMARY_PROVIDER=groq puts that provider first (Groq answers in about a second; the
  // free Token Router model can take ten). The others stay behind it, in order, as backups.
  const primary = env("WELCLY_PRIMARY_PROVIDER").toLowerCase();
  const at = primary ? list.findIndex((p) => p.id === primary) : -1;
  if (at > 0) list.unshift(...list.splice(at, 1));
  return list;
}

function groqReasoningEffort() {
  const v = env("GROQ_REASONING_EFFORT").toLowerCase();
  return v === "medium" || v === "high" ? v : "low";
}

/**
 * Providers that just failed wait at the back of the line for a while, so the next shopper
 * isn't made to sit through the same 12-second timeout: a timeout or server error for 5
 * minutes, a rate limit (429) for 1 minute. They are still tried last, never dropped.
 */
const coolingUntil = new Map<string, number>();
export function noteProviderFailure(id: string, status: number | null, now = Date.now()) {
  // A slow start (408) is usually one busy moment on a free model: try it again soon.
  if (status === 408) coolingUntil.set(id, now + 30_000);
  else if (status === 429) coolingUntil.set(id, now + 60_000);
  else if (!status || status >= 500) coolingUntil.set(id, now + 5 * 60_000);
}
/** Forget every cool-down (tests that fail providers on purpose start clean). */
export function resetProviderCooldown() {
  coolingUntil.clear();
}
export function noteProviderSuccess(id: string) {
  coolingUntil.delete(id);
  failStreak.delete(id);
}
/** Failures in a row per provider, so the main model failing while backups answer is noticed. */
const failStreak = new Map<string, number>();
const PRIMARY_ALERT_AFTER = 3;
export function byCooldown<T extends { id: string }>(list: T[], now = Date.now()): T[] {
  const cooling = (p: T) => (coolingUntil.get(p.id) || 0) > now;
  return [...list.filter((p) => !cooling(p)), ...list.filter(cooling)];
}

/** How long the first provider has alone before the next one starts too (0 turns racing off). */
function hedgeMs() {
  const raw = process.env.WELCLY_HEDGE_MS;
  const n = raw === undefined || raw === "" ? 3000 : Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 3000;
}

type Attempt = { text: string } | { status: number | null };

/**
 * Asks the providers in order. If the first hasn't answered (or started streaming) within
 * hedgeMs, the next ones start too, and the first good answer wins: a slow free model costs the
 * shopper about 3 seconds, not 6 plus the backup's time. Only one provider's words ever stream
 * to the shopper; if that one fails midway, the shown text is reset for the next.
 */
export async function completeChat(opts: CompleteOpts): Promise<string | null> {
  const configured = buildProviders();
  const mainId = configured[0]?.id;
  const providers = byCooldown(configured);
  if (!providers.length) return null;
  let owner: string | null = null;
  const forProvider = (id: string): CompleteOpts =>
    opts.onText
      ? {
          ...opts,
          onText: (delta) => {
            if (owner === null) owner = id;
            if (owner === id) opts.onText!(delta);
          },
        }
      : opts;

  const attempt = async (provider: (typeof providers)[number]): Promise<Attempt> => {
    const started = Date.now();
    try {
      const text = await provider.complete(forProvider(provider.id));
      logEvent("llm", { provider: provider.id, tier: opts.tier, ok: true, latency_ms: Date.now() - started });
      noteProviderSuccess(provider.id);
      return { text };
    } catch (error) {
      const status =
        error && typeof error === "object" && "status" in error
          ? Number((error as { status?: number }).status) || null
          : null;
      logEvent("llm", { provider: provider.id, tier: opts.tier, ok: false, status: status ?? 0, latency_ms: Date.now() - started });
      noteProviderFailure(provider.id, status);
      // The main model failing again and again (backups quietly answer): tell the owner, once
      // per 10 minutes, so a dead key or a removed free model never goes unnoticed.
      const streak = (failStreak.get(provider.id) || 0) + 1;
      failStreak.set(provider.id, streak);
      if (streak === PRIMARY_ALERT_AFTER && provider.id === mainId)
        void sendOpsAlert("llm_primary_failing", `Main model (${provider.id}) failed ${streak} times in a row; backups are answering`, {
          status: status ?? "none",
          tier: opts.tier,
        });
      // Words already shown from this provider are taken back before another answers.
      if (owner === provider.id) {
        owner = null;
        opts.onReset?.();
      }
      return { status };
    }
  };
  /** A string answers; null stops (an error that more providers won't fix); undefined tries on. */
  const outcome = (r: Attempt) => ("text" in r ? r.text : shouldFallback(r.status) ? undefined : null);
  const inOrder = async (list: typeof providers) => {
    for (const p of list) {
      const r = outcome(await attempt(p));
      if (r !== undefined) return r;
    }
    return undefined;
  };

  const [primary, ...rest] = providers;
  const first = attempt(primary).then(outcome);
  const wait = hedgeMs();
  let result: string | null | undefined;
  if (!rest.length || wait === 0) {
    result = await first;
    if (result === undefined) result = await inOrder(rest);
  } else {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const early = await Promise.race([
      first,
      new Promise<"race">((resolve) => (timer = setTimeout(() => resolve("race"), wait))),
    ]);
    clearTimeout(timer);
    if (early !== "race") {
      result = early === undefined ? await inOrder(rest) : early;
    } else if (owner === primary.id) {
      // Already streaming words to the shopper: let it finish.
      result = await first;
      if (result === undefined) result = await inOrder(rest);
    } else {
      // Slow to start: the backups go too, and the first good answer wins.
      const backup = inOrder(rest);
      result = await new Promise<string | null | undefined>((resolve) => {
        let pending = 2;
        const settle = (v: string | null | undefined) => {
          if (typeof v === "string") resolve(v);
          else if (--pending === 0) resolve(v === null ? null : undefined);
        };
        void first.then(settle);
        void backup.then(settle);
      });
    }
  }
  if (typeof result === "string") return result;
  if (result === undefined)
    void sendOpsAlert("llm_all_failed", "All configured LLM providers failed; falling back to verified quotes", {
      providers: providers.map((p) => p.id).join(","),
      tier: opts.tier,
    });
  return null;
}

/** Providers that accept a photo in the standard (OpenAI-style) message format. */
const VISION_PROVIDERS: ProviderId[] = ["tokenrouter", "llm", "orcarouter", "openrouter"];

/**
 * Reads one photo with the first provider that can, falling through on errors like
 * completeChat. Returns the model's short text, or null when none could.
 */
export async function completeVision(prompt: string, imageDataUrl: string): Promise<string | null> {
  const providers = buildProviders().filter((p) => VISION_PROVIDERS.includes(p.id));
  for (const provider of providers) {
    const started = Date.now();
    try {
      const text = await provider.complete({
        tier: "light",
        maxTokens: 600,
        temperature: 0,
        noThinking: true,
        messages: [
          {
            role: "user",
            // Text plus the photo: the message format every vision provider here accepts.
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ] as unknown as string,
          },
        ],
      });
      logEvent("vision", { provider: provider.id, ok: true, latency_ms: Date.now() - started });
      return text;
    } catch (error) {
      const status = (error as { status?: number }).status ?? 0;
      logEvent("vision", { provider: provider.id, ok: false, status, latency_ms: Date.now() - started });
      if (!shouldFallback(status || null)) return null;
    }
  }
  return null;
}

export async function embedTexts(texts: string[]): Promise<(number[] | null)[]> {
  if (!texts.length) return [];
  const attempts: Array<() => Promise<(number[] | null)[] | null>> = [];

  const azureEndpoint = env("AZURE_OPENAI_ENDPOINT");
  const azureKey = env("AZURE_OPENAI_API_KEY");
  const azureEmbed = env("AZURE_OPENAI_EMBED_DEPLOYMENT");
  if (azureEndpoint && azureKey && azureEmbed) {
    attempts.push(() => embedAzure(texts, azureEndpoint, azureKey, azureEmbed));
  }
  const orca = env("ORCAROUTER_API_KEY");
  if (orca) {
    attempts.push(() =>
      embedOpenAi(
        texts,
        env("ORCAROUTER_BASE_URL") || "https://api.orcarouter.ai/v1",
        orca,
        env("ORCAROUTER_EMBED_MODEL") || "text-embedding-3-small",
        "orcarouter",
      ),
    );
  }
  const openrouter = env("OPENROUTER_API_KEY");
  if (openrouter) {
    attempts.push(() =>
      embedOpenAi(
        texts,
        "https://openrouter.ai/api/v1",
        openrouter,
        env("OPENROUTER_EMBED_MODEL") || "openai/text-embedding-3-small",
        "openrouter",
      ),
    );
  }

  // Embeddings cost little, but a flood still adds up: they share a daily ceiling too. Over it,
  // search uses keywords only (the answers still come from the pages).
  if (attempts.length) {
    const { allowEmbeddingCall } = await import("./spend");
    if (!(await allowEmbeddingCall())) return texts.map(() => null);
  }
  for (const attempt of attempts) {
    try {
      const vectors = await attempt();
      if (vectors && vectors.some(Boolean)) return vectors;
    } catch (error) {
      const status =
        error && typeof error === "object" && "status" in error
          ? Number((error as { status?: number }).status) || 0
          : 0;
      logEvent("embed", { ok: false, status });
    }
  }
  return texts.map(() => null);
}

async function embedAzure(texts: string[], endpoint: string, key: string, deployment: string) {
  const version = env("AZURE_OPENAI_API_VERSION") || "2024-10-21";
  const out: (number[] | null)[] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 7000));
    const response = await fetchImpl(
      `${endpoint.replace(/\/$/, "")}/openai/deployments/${deployment}/embeddings?api-version=${version}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: { "api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ input: batch }),
      },
    );
    if (!response.ok) {
      throw Object.assign(new Error(`azure embed ${response.status}`), { status: response.status });
    }
    const json = (await response.json()) as {
      data?: { embedding?: number[]; index?: number }[];
    };
    const byIndex = new Map(
      (json.data || []).map((row) => [row.index ?? 0, fitEmbedding(row.embedding)]),
    );
    batch.forEach((_, idx) => out.push(byIndex.get(idx) || null));
  }
  logEvent("embed", { provider: "azure", ok: true });
  return out;
}

async function embedOpenAi(
  texts: string[],
  base: string,
  key: string,
  model: string,
  provider: string,
) {
  const out: (number[] | null)[] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 7000));
    const response = await fetchImpl(`${base.replace(/\/$/, "")}/embeddings`, {
      method: "POST",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "Welcly",
      },
      body: JSON.stringify({ model, input: batch }),
    });
    if (!response.ok) {
      throw Object.assign(new Error(`${provider} embed ${response.status}`), {
        status: response.status,
      });
    }
    const json = (await response.json()) as {
      data?: { embedding?: number[]; index?: number }[];
    };
    const byIndex = new Map(
      (json.data || []).map((row) => [row.index ?? 0, fitEmbedding(row.embedding)]),
    );
    batch.forEach((_, idx) => out.push(byIndex.get(idx) || null));
  }
  logEvent("embed", { provider, ok: true });
  return out;
}

/** pgvector column is vector(1536). Drop anything else. */
export function fitEmbedding(vector: number[] | null | undefined) {
  if (!vector || vector.length !== 1536) return null;
  return vector;
}
