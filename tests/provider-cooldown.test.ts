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
