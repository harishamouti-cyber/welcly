import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

test("draftDaysLeft counts down whole days from 7 and stops at 0", async () => {
  const { draftDaysLeft, DRAFT_DAYS } = await import("../src/lib/drafts");
  const now = Date.parse("2026-12-09T12:00:00Z");
  const made = (hoursAgo: number) => ({ created_at: new Date(now - hoursAgo * 3600_000).toISOString() });
  assert.equal(DRAFT_DAYS, 7);
  assert.equal(draftDaysLeft(made(0), now), 7);
  assert.equal(draftDaysLeft(made(1), now), 7);
  assert.equal(draftDaysLeft(made(24 * 6 + 1), now), 1);
  assert.equal(draftDaysLeft(made(24 * 7), now), 0);
  assert.equal(draftDaysLeft(made(24 * 30), now), 0);
});
