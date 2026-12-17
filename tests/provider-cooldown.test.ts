import { test } from "node:test";
import assert from "node:assert/strict";

test("a provider that just timed out or hit its limit is tried last, then comes back", async () => {
  const { byCooldown, noteProviderFailure, noteProviderSuccess } = await import("../src/lib/providers");
  const list = [{ id: "groq" }, { id: "tokenrouter" }, { id: "openrouter" }];
  const now = 1_000_000;
  noteProviderFailure("groq", 429, now);
  noteProviderFailure("tokenrouter", null, now);
  assert.deepEqual(byCooldown(list, now + 1000).map((p) => p.id), ["openrouter", "groq", "tokenrouter"]);
  // Rate limits cool for a minute, timeouts for five.
  assert.deepEqual(byCooldown(list, now + 61_000).map((p) => p.id), ["groq", "openrouter", "tokenrouter"]);
  assert.deepEqual(byCooldown(list, now + 301_000).map((p) => p.id), ["groq", "tokenrouter", "openrouter"]);
  noteProviderFailure("openrouter", 503, now);
  noteProviderSuccess("openrouter");
  assert.deepEqual(byCooldown(list, now + 1000).map((p) => p.id).at(0), "openrouter");
});

test("the main model failing 3 times in a row alerts the owner, even while a backup answers", async () => {
  const { completeChat, setProviderFetch, resetProviderCooldown } = await import("../src/lib/providers");
  const keep = { ...process.env };
  for (const k of ["LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OPS_ALERT_EMAIL"])
    delete process.env[k];
  Object.assign(process.env, {
    TOKENROUTER_API_KEY: "t",
    GROQ_API_KEY: "g",
    WELCLY_PRIMARY_PROVIDER: "tokenrouter",
    WELCLY_HEDGE_MS: "0",
    OPS_ALERT_WEBHOOK_URL: "https://hooks.example/alert",
  });
  const alerts: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
    alerts.push(String(init?.body || ""));
    return new Response("ok");
  }) as typeof fetch;
  setProviderFetch(async (u) =>
    /tokenrouter/i.test(String(u))
      ? new Response("down", { status: 500 })
      : new Response(JSON.stringify({ choices: [{ message: { content: "from backup" } }] }), { status: 200 }),
  );
  try {
    const replies: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      resetProviderCooldown();
      replies.push(await completeChat({ tier: "light", messages: [{ role: "user", content: "hi" }] }));
      assert.equal(alerts.length, i < 2 ? 0 : 1);
    }
    assert.deepEqual(replies, ["from backup", "from backup", "from backup"]);
    assert.match(alerts[0], /Main model \(tokenrouter\) failed 3 times in a row/);
  } finally {
    setProviderFetch(null);
    globalThis.fetch = realFetch;
    for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k];
    Object.assign(process.env, keep);
  }
});
