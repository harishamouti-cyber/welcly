import test from "node:test";
import assert from "node:assert/strict";
import { deliveryWindow, findSize } from "../src/lib/fit-and-delivery";
import { buildTrustQuestions } from "../src/lib/trust-report";
import { businessType } from "../src/lib/business-types";
import { findConflicts } from "../src/lib/conflicts";
import { pageLang } from "../src/lib/answers";
import type { SourcePage } from "../src/lib/types";

const page = (id: string, title: string, text: string): SourcePage => ({
  id,
  shop_id: "s",
  url: `https://x.test/${id}`,
  title,
  text,
  fetched_at: "",
});
const monday = new Date("2026-12-07T09:00:00Z");

test("delivery dates follow an edited page straight away", () => {
  const a = deliveryWindow(
    "When would it arrive in Canada?",
    [page("d", "Delivery", "Delivery to Canada takes 3 to 5 working days.")],
    monday,
  );
  assert.equal(a?.min, 3);
  const b = deliveryWindow(
    "When would it arrive in Canada?",
    [page("d", "Delivery", "Delivery to Canada takes 7 to 10 working days.")],
    monday,
  );
  assert.equal(b?.min, 7);
  assert.equal(b?.max, 10);
  // The answer quotes the page object it was given, not an older copy.
  const fresh = page(
    "d",
    "Shipping info",
    "Delivery to Canada takes 7 to 10 working days.",
  );
  assert.equal(
    deliveryWindow("When would it arrive in Canada?", [fresh], monday)?.page,
    fresh,
  );
  // Text removed: no dates.
  assert.equal(
    deliveryWindow(
      "When would it arrive in Canada?",
      [page("d", "Delivery", "Ask us about delivery.")],
      monday,
    ),
    null,
  );
});

test("the size finder follows an edited size chart", () => {
  const chart = (m: string) => [
    page(
      "s",
      "Size chart",
      `Size chart (cm)\nSize S: Chest 86-91\nSize M: Chest ${m}`,
    ),
  ];
  assert.equal(findSize("chest 98cm", chart("96-101"))?.size, "M");
  assert.equal(findSize("chest 98cm", chart("92-95"))?.size, null);
});

test("trust questions and business type follow edited pages", () => {
  const plain = [page("t", "About", "We make candles.")];
  assert.ok(
    !buildTrustQuestions(plain).some((q) => q.q === "Do you offer a warranty?"),
  );
  const edited = [
    page(
      "t",
      "About",
      "We make candles. Every candle has a one-year warranty.",
    ),
  ];
  assert.ok(
    buildTrustQuestions(edited).some((q) => q.q === "Do you offer a warranty?"),
  );
  const before = businessType([page("b", "Home", "We make candles.")]);
  assert.equal(before, "shop");
});

test("the disagreeing-pages check never reuses a result for different pages", () => {
  const a = page("a", "Returns", "Returns are accepted within 30 days.");
  const b = page("b", "FAQ", "Returns are accepted within 14 days.");
  assert.equal(findConflicts([a, b]).length, 1);
  assert.equal(findConflicts([a, b]).length, 1);
  assert.equal(findConflicts([a]).length, 0);
  assert.equal(
    findConflicts([a, { ...b, text: "Returns are accepted within 30 days." }])
      .length,
    0,
  );
});

test("page language is remembered without changing the answer", () => {
  assert.equal(pageLang("https://x.test/fr/livraison"), "fr");
  assert.equal(pageLang("https://x.test/fr/livraison"), "fr");
  assert.equal(pageLang("https://x.test/delivery"), null);
  assert.equal(pageLang("welcly://answers/1"), null);
});

test("remembered search results follow edited pages and hand back the caller's pages", async () => {
  const { retrieve } = await import("../src/lib/answers");
  const v1 = [page("r1", "Delivery", "Delivery to Canada takes 5 to 7 days."), page("r2", "About", "We roast coffee in Leeds.")];
  const first = retrieve("How long is delivery to Canada?", v1);
  assert.match(first[0].text, /5 to 7 days/);
  assert.equal(first[0].page, v1[0]);
  // Asked again: same answer, fresh objects, so changing one result never changes the next.
  const again = retrieve("How long is delivery to Canada?", v1);
  assert.deepEqual(again.map((r) => r.text), first.map((r) => r.text));
  again[0].text = "changed";
  assert.match(retrieve("How long is delivery to Canada?", v1)[0].text, /5 to 7 days/);
  // Same pages as new objects with a new address: results point at the new objects.
  const moved = v1.map((p) => ({ ...p, url: `${p.url}?v=2` }));
  assert.equal(retrieve("How long is delivery to Canada?", moved)[0].page, moved[0]);
  // Edited page: the new text, never the remembered result.
  const v2 = [page("r1", "Delivery", "Delivery to Canada takes 10 to 14 days."), v1[1]];
  assert.match(retrieve("How long is delivery to Canada?", v2)[0].text, /10 to 14 days/);
  // Pages in a different order: positions are not mixed up.
  const swapped = [v2[1], v2[0]];
  assert.equal(retrieve("How long is delivery to Canada?", swapped)[0].page, v2[0]);
});
