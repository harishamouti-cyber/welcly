import test, { beforeEach } from "node:test";

// Each test fails providers on purpose: start without remembered cool-downs.
beforeEach(async () => (await import("../src/lib/providers")).resetProviderCooldown());
import assert from "node:assert/strict";
import { completeChat, setProviderFetch } from "../src/lib/providers";

const KEYS = ["WELCLY_PRIMARY_PROVIDER", "GROQ_REASONING_EFFORT", "TOKENROUTER_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_ENDPOINT", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_MODEL", "WELCLY_PRIMARY_FIRST_WORDS_MS"];
function withEnv(env: Record<string, string>, run: () => Promise<void>) {
  const keep = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  return run().finally(() => {
    for (const k of KEYS) if (keep[k] === undefined) delete process.env[k];
      else process.env[k] = keep[k];
    setProviderFetch(null);
  });
}
const json = (text: string) => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
/** Never answers until aborted, like a free model that is stuck. */
const hang = (signal?: AbortSignal | null) =>
  new Promise<Response>((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason)));

test("a stuck free model hands over to Groq after the first-words wait, with Groq's current model", () =>
  withEnv({ TOKENROUTER_API_KEY: "t", GROQ_API_KEY: "g", WELCLY_PRIMARY_FIRST_WORDS_MS: "2000" }, async () => {
    let groqModel = "";
    setProviderFetch((async (url: string, init?: RequestInit) => {
      if (String(url).includes("tokenrouter")) return hang(init?.signal);
      groqModel = JSON.parse(String(init?.body)).model;
      return json("from groq");
    }) as never);
    const t = Date.now();
    assert.equal(await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }] }), "from groq");
    const took = Date.now() - t;
    assert.ok(took >= 1900 && took < 5000, `took ${took}ms`);
    assert.equal(groqModel, "openai/gpt-oss-120b");
  }));

test("a reply that has started is not cut off by the first-words wait", () =>
  withEnv({ TOKENROUTER_API_KEY: "t", GROQ_API_KEY: "g", WELCLY_PRIMARY_FIRST_WORDS_MS: "2000" }, async () => {
    setProviderFetch((async (url: string) => {
      if (!String(url).includes("tokenrouter")) return json("from groq");
      const enc = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        async start(c) {
          c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"Slow "}}]}\n\n'));
          await new Promise((r) => setTimeout(r, 3000)); // longer than the first-words wait
          c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"but sure."}}]}\n\ndata: [DONE]\n\n'));
          c.close();
        },
      });
      return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
    }) as never);
    const pieces: string[] = [];
    const text = await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }], onText: (d) => pieces.push(d) });
    assert.equal(text, "Slow but sure.");
    assert.deepEqual(pieces, ["Slow ", "but sure."]);
  }));

test("an owner's GROQ_MODEL setting wins over the built-in default", () =>
  withEnv({ GROQ_API_KEY: "g", GROQ_MODEL: "qwen/qwen3.8-27b" }, async () => {
    let model = "";
    setProviderFetch((async (_url: string, init?: RequestInit) => {
      model = JSON.parse(String(init?.body)).model;
      return json("ok");
    }) as never);
    await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }] });
    assert.equal(model, "qwen/qwen3.8-27b");
  }));

test("WELCLY_PRIMARY_PROVIDER=groq puts Groq first, with low reasoning, and keeps the rest as backups", () =>
  withEnv({ TOKENROUTER_API_KEY: "t", GROQ_API_KEY: "g", OPENROUTER_API_KEY: "o" }, async () => {
    const { configuredProviders } = await import("../src/lib/providers");
    assert.deepEqual(configuredProviders(), ["tokenrouter", "groq", "openrouter"]);
    process.env.WELCLY_PRIMARY_PROVIDER = "groq";
    try {
      assert.deepEqual(configuredProviders(), ["groq", "tokenrouter", "openrouter"]);
      const sent: Array<{ url: string; effort?: string }> = [];
      setProviderFetch((async (url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        sent.push({ url: String(url), effort: body.reasoning_effort });
        // Groq over its free daily limit: the free Token Router model answers instead.
        if (String(url).includes("groq")) return new Response("limit", { status: 429 });
        return json("from tokenrouter");
      }) as never);
      assert.equal(await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }] }), "from tokenrouter");
      assert.ok(sent[0].url.includes("groq") && sent[0].effort === "low");
      assert.ok(sent[1].url.includes("tokenrouter") && sent[1].effort === undefined);
    } finally {
      delete process.env.WELCLY_PRIMARY_PROVIDER;
    }
  }));
