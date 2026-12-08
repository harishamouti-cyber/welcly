import assert from "node:assert/strict";
import { test } from "node:test";
import { giftFinder, relatedItems } from "../src/lib/selling";
import { leaveOffer } from "../src/lib/offer";
import type { CatalogItem } from "../src/lib/types";

let n = 0;
const p = (title: string, price: number, over: Partial<CatalogItem> = {}): CatalogItem => ({
  id: String(++n), kind: "product", title, url: `https://s.test/products/${n}`, image: null,
  price: `£${price}`, price_raw: String(price), variant: null, description: null, fetched_at: "", ...over,
});
const catalog = [
  p("Women's Linen Shirt", 40), p("Women's Wool Scarf", 25), p("Women's Silk Scarf", 60),
  p("Men's Linen Shirt", 45), p("Men's Leather Belt", 30), p("Scented Candle", 15),
  p("Kids Rain Boots", 20), p("Gift Card", 50), p("Linen Trousers", 55, { available: false }),
];

test("gift finder asks who, then budget, then shows real products under budget", () => {
  const one = giftFinder("Any gift ideas?", catalog)!;
  assert.match(one.content, /Who is it for/);
  assert.ok(one.chips.includes("Gift for her") && one.chips.includes("Gift for anyone"));
  const two = giftFinder("Gift for her", catalog)!;
  assert.match(two.content, /spend/);
  assert.ok(two.chips.every((c) => /^Gift for her under £\d+$/.test(c)));
  const three = giftFinder("Gift for her under £45", catalog)!;
  assert.deepEqual(three.items.map((c) => c.title), ["Women's Linen Shirt", "Women's Wool Scarf"]);
});

test("gift finder stays out of gift-card, wrapping and 'send as a gift' questions", () => {
  assert.equal(giftFinder("Do you sell gift cards?", catalog), null);
  assert.equal(giftFinder("Can you gift wrap it?", catalog), null);
  assert.equal(giftFinder("Can I send this as a gift?", catalog), null);
  assert.equal(giftFinder("Do you do birthday cakes?", catalog), null);
});

test("related items are similar, in stock and never the same product", () => {
  const shirt = catalog[0];
  const rel = relatedItems(shirt, catalog);
  assert.ok(rel.length > 0 && rel.length <= 2);
  assert.ok(rel.every((c) => c.id !== shirt.id && c.available !== false));
  assert.equal(rel[0].title, "Men's Linen Shirt");
  assert.deepEqual(relatedItems(p("Zzz", 5), catalog), []);
});

test("leaving offer uses only the owner's code and text without claiming checkout validity", () => {
  assert.equal(
    leaveOffer({ leave_offer_code: "STAY10", leave_offer_text: "10% off your first order." }),
    "Before you go: 10% off your first order. Code from the shop: STAY10",
  );
  assert.equal(leaveOffer({ leave_offer_code: "STAY10" }), "Code from the shop: STAY10");
  assert.equal(leaveOffer({ leave_offer_code: "bad code!" }), null);
  assert.equal(leaveOffer(undefined), null);
});
