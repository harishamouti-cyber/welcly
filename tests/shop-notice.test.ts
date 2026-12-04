import assert from "node:assert/strict";
import { test } from "node:test";
import { activeNotice, withNotice } from "../src/lib/notice";
import { publicShop, type Answer, type Shop } from "../src/lib/types";

const notice = "Closed 24 to 26 December. Orders placed then ship on 27 December.";
const shop = (setup: Shop["setup"]) => ({ setup }) as Pick<Shop, "setup">;

test("notice shows up to and including its end date, then switches off", () => {
  const s = shop({ notice, notice_until: "2026-12-26" });
  assert.equal(activeNotice(s, new Date("2026-12-26T23:00:00Z")), notice);
  assert.equal(activeNotice(s, new Date("2026-12-27T00:00:01Z")), null);
  assert.equal(activeNotice(shop({ notice }), new Date("2030-01-01")), notice);
  assert.equal(activeNotice(shop({ notice: "  " })), null);
  assert.equal(activeNotice(shop(undefined)), null);
});

test("notice is added to delivery and opening-time answers only, once", () => {
  const base: Answer = { content: "UK delivery takes 2 to 3 days.", sources: [], unknown: false };
  const out = withNotice(base, notice, "How long does delivery take?", "https://shop.test");
  assert.match(out.content, /Please note: Closed 24 to 26 December/);
  assert.equal(out.sources.at(-1)?.title, "Shop notice");
  assert.equal(withNotice(out, notice, "When will my order ship?", "x").content, out.content);
  assert.equal(withNotice(base, notice, "Is the jacket waterproof?", "x"), base);
  assert.equal(withNotice(base, null, "Are you open today?", "x"), base);
});

test("the chat window gets the notice only while it is in force", () => {
  const full = {
    id: "1", slug: "s", name: "S", site_url: "https://s.test", greeting: "Hi", unknown_reply: "?",
    brand_color: "#000000", visits_enabled: false,
  } as Shop;
  assert.equal(publicShop({ ...full, setup: { notice } }).notice, notice);
  assert.equal(publicShop({ ...full, setup: { notice, notice_until: "2000-01-01" } }).notice, null);
});
