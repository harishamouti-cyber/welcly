import test from "node:test";
import assert from "node:assert/strict";

for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY"])
  delete process.env[key];

async function bodySent(model: string) {
  const { completeChat, setProviderFetch, resetProviderCooldown } = await import("../src/lib/providers");
  resetProviderCooldown();
  process.env.TOKENROUTER_API_KEY = "test-key";
  process.env.TOKENROUTER_MODEL = model;
  process.env.TOKENROUTER_LIGHT_MODEL = model;
  let body: Record<string, unknown> = {};
  setProviderFetch(async (_u, init) => {
    body = JSON.parse(String(init?.body || "{}"));
    return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
  });
  try {
    await completeChat({ tier: "light", noThinking: true, messages: [{ role: "user", content: "hi" }] });
  } finally {
    setProviderFetch(null);
    delete process.env.TOKENROUTER_API_KEY;
    delete process.env.TOKENROUTER_MODEL;
    delete process.env.TOKENROUTER_LIGHT_MODEL;
  }
  return body;
}

test("'skip thinking' goes only to DeepSeek: GLM rejects the whole request with it", async () => {
  assert.deepEqual((await bodySent("deepseek/deepseek-v4.1-flash-1017-free")).thinking, { type: "disabled" });
  const glm = await bodySent("z-ai/glm-5.3-flash-free");
  assert.equal(glm.model, "z-ai/glm-5.3-flash-free");
  assert.equal("thinking" in glm, false);
});

test("GLM 5.3 Flash is the default Token Router model, for answers and quick tasks", async () => {
  const { completeChat, setProviderFetch, resetProviderCooldown } = await import("../src/lib/providers");
  resetProviderCooldown();
  process.env.TOKENROUTER_API_KEY = "test-key";
  const models: string[] = [];
  setProviderFetch(async (_u, init) => {
    models.push(JSON.parse(String(init?.body || "{}")).model);
    return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
  });
  try {
    await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }] });
    await completeChat({ tier: "light", messages: [{ role: "user", content: "hi" }] });
  } finally {
    setProviderFetch(null);
    delete process.env.TOKENROUTER_API_KEY;
  }
  assert.deepEqual(models, ["z-ai/glm-5.3-flash-free", "z-ai/glm-5.3-flash-free"]);
});

test("a slow start sidelines a model for 30 seconds, not 5 minutes like a real failure", async () => {
  const { noteProviderFailure, byCooldown, resetProviderCooldown } = await import("../src/lib/providers");
  resetProviderCooldown();
  const list = [{ id: "tokenrouter" }, { id: "groq" }];
  noteProviderFailure("tokenrouter", 408, 0);
  assert.deepEqual(byCooldown(list, 10_000).map((p) => p.id), ["groq", "tokenrouter"]);
  assert.deepEqual(byCooldown(list, 31_000).map((p) => p.id), ["tokenrouter", "groq"]);
  noteProviderFailure("tokenrouter", 500, 0);
  assert.deepEqual(byCooldown(list, 31_000).map((p) => p.id), ["groq", "tokenrouter"]);
  resetProviderCooldown();
});

async function race(delays: { tokenrouter: number | "fail"; groq: number }, stream = false) {
  const { completeChat, setProviderFetch, resetProviderCooldown } = await import("../src/lib/providers");
  resetProviderCooldown();
  Object.assign(process.env, { TOKENROUTER_API_KEY: "t", GROQ_API_KEY: "g", WELCLY_HEDGE_MS: "60" });
  const called: string[] = [];
  const shown: string[] = [];
  setProviderFetch(async (url) => {
    const id = String(url).includes("groq") ? "groq" : "tokenrouter";
    called.push(id);
    const d = delays[id as "tokenrouter" | "groq"];
    if (d === "fail") return new Response("down", { status: 503 });
    await new Promise((r) => setTimeout(r, d));
    if (stream)
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: `from-${id}` } }] })}\n\ndata: [DONE]\n\n`, { status: 200, headers: { "Content-Type": "text/event-stream" } });
    return new Response(JSON.stringify({ choices: [{ message: { content: `from-${id}` } }] }), { status: 200 });
  });
  try {
    const text = await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }], ...(stream ? { onText: (d: string) => shown.push(d) } : {}) });
    return { text, called, shown };
  } finally {
    setProviderFetch(null);
    for (const k of ["TOKENROUTER_API_KEY", "GROQ_API_KEY", "WELCLY_HEDGE_MS"]) delete process.env[k];
    resetProviderCooldown();
  }
}

test("a slow first model races the backup: the first good answer wins", async () => {
  const r = await race({ tokenrouter: 400, groq: 10 });
  assert.equal(r.text, "from-groq");
  assert.deepEqual(r.called, ["tokenrouter", "groq"]);
});

test("a fast first model never wakes the backup", async () => {
  const r = await race({ tokenrouter: 10, groq: 10 });
  assert.equal(r.text, "from-tokenrouter");
  assert.deepEqual(r.called, ["tokenrouter"]);
});

test("a failed first model hands over at once", async () => {
  const r = await race({ tokenrouter: "fail", groq: 10 });
  assert.equal(r.text, "from-groq");
});

test("while racing, only one model's words reach the shopper", async () => {
  const r = await race({ tokenrouter: 300, groq: 10 }, true);
  assert.equal(r.text, "from-groq");
  assert.deepEqual(r.shown, ["from-groq"]);
});
