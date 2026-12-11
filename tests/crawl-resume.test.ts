import { test } from "node:test";
import assert from "node:assert/strict";

test("reading that made no progress for 3 minutes counts as stalled", async () => {
  const { crawlStalled } = await import("../src/lib/crawl/resume");
  const now = Date.parse("2026-12-11T18:30:00Z");
  const base = { crawl_status: "running", crawl_token: "t", created_at: "2026-12-11T18:10:00Z", last_synced_at: "2026-12-11T18:10:00Z" };
  assert.equal(crawlStalled({ ...base, setup: { crawl_tick_at: "2026-12-11T18:29:00Z" } } as never, now), false);
  assert.equal(crawlStalled({ ...base, setup: { crawl_tick_at: "2026-12-11T18:20:00Z" } } as never, now), true);
  // November chatbots with no progress mark at all.
  assert.equal(crawlStalled({ ...base, setup: {}, last_synced_at: "2026-11-10T10:00:00Z" } as never, now), true);
  assert.equal(crawlStalled({ ...base, crawl_status: "ready", setup: {} } as never, now), false);
  assert.equal(crawlStalled({ ...base, crawl_token: null, setup: {} } as never, now), false);
});
