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
