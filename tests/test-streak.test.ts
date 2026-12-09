import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

test("testStreak counts only the unbroken run of all-pass runs at the end", async () => {
  const { testStreak } = await import("../src/lib/answer-tests");
  const run = (d: number, passed: number, total = 4) => ({ at: `2026-12-0${d}T10:00:00Z`, passed, total });
  assert.equal(testStreak([]), null);
  assert.equal(testStreak([run(1, 4), run(2, 3)]), null);
  assert.deepEqual(testStreak([run(1, 4), run(2, 3), run(3, 4), run(4, 4)]), { runs: 2, since: run(3, 4).at });
  assert.deepEqual(testStreak([run(1, 4)]), { runs: 1, since: run(1, 4).at });
  assert.equal(testStreak([run(1, 0, 0)]), null);
});
