import test from "node:test";
import assert from "node:assert/strict";
import { findProducts, matchCatalogItems, productFinderAnswer, guidedSellingReply } from "../src/lib/catalog";
import type { CatalogItem } from "../src/lib/types";

const item = (id: string, title: string, price: string, extra: Partial<CatalogItem> = {}): CatalogItem =>
  ({ id, kind: "product", title, price, price_raw: price.replace(/[^0-9.]/g, ""), url: `https://shop.test/products/${id}`, image: `https://shop.test/${id}.jpg`, ...extra }) as CatalogItem;

const catalog = [
  item("tee", "Classic Cotton Tee", "$24.00", { description: "A clean, everyday crew neck." }),
  item("kids-tee", "Kids' Everyday Tee", "$18.00"),
  item("sweater", "Cotton Knit Sweater", "$68.00"),
  item("hoodie", "Essential Hoodie", "$48.00", { description: "Our go-to layer in brushed-back cotton fleece." }),
  item("chino", "Slim Chino", "$54.00"),
  item("trousers", "Wide-Leg Trousers", "$62.00"),
  item("parka", "Sage Sherpa Parka", "$89.00"),
  item("jacket", "Denim Jacket", "$89.00"),
  item("dress", "Linen Midi Dress", "$59.00"),
  item("red-top", "Red Corset Top", "$38.00"),
  item("ankle-navy", "Anytime Ankle Sock - Deep Navy", "$16.00"),
  item("ankle-grey", "Anytime Ankle Sock - Medium Grey", "$16.00"),
  item("noshow", "Anytime No Show Sock - Blizzard", "$14.00"),
  item("crew", "Anytime Crew Sock - Bark Grey", "$18.00"),
  item("gift", "Shop Gift Card", "$25.00"),
];

test("a product asked for by name gets its card and a plain answer", () => {
  const a = productFinderAnswer("Do you have a denim jacket?", catalog)!;
  assert.deepEqual(a.items.map((c) => c.id), ["jacket"]);
  assert.match(a.content, /Denim Jacket for \$89\.00/);
  assert.match(productFinderAnswer("how much is the essential hoodie", catalog)!.content, /^Essential Hoodie is \$48\.00\./);
  assert.deepEqual(productFinderAnswer("hoodie", catalog)!.items.map((c) => c.id), ["hoodie"]);
});

test("other words for the same product find it", () => {
  const ids = (q: string) => (productFinderAnswer(q, catalog)?.items || []).map((c) => c.id);
  assert.ok(ids("do you sell jumpers").includes("sweater"));
  assert.deepEqual(ids("t-shirts").sort(), ["kids-tee", "tee"]);
  assert.ok(ids("I need pants").includes("chino"));
  assert.ok(ids("any coats?").some((id) => id === "parka" || id === "jacket"));
  assert.deepEqual(ids("dresses"), ["dress"]);
});

test("words side by side in the question beat one shared word", () => {
  assert.equal(matchCatalogItems("do you have no show socks", catalog)[0].id, "noshow");
});

test("different products come before more colours of the same one", () => {
  const ids = matchCatalogItems("socks", catalog).map((c) => c.id);
  assert.equal(new Set(ids.map((id) => id.split("-")[0])).size, 3, ids.join(","));
});

test("no guessing: details, missing colours and unknown products go elsewhere", () => {
  assert.equal(productFinderAnswer("what sizes does the denim jacket come in", catalog), null);
  assert.equal(productFinderAnswer("do you have a green hoodie", catalog), null);
  assert.equal(productFinderAnswer("do you sell plane tickets", catalog), null);
  assert.equal(productFinderAnswer("what is your return policy", catalog), null);
  assert.deepEqual(productFinderAnswer("red top", catalog)!.items.map((c) => c.id), ["red-top"]);
});

test("gift cards only when asked for", () => {
  assert.deepEqual(productFinderAnswer("gift card", catalog)!.items.map((c) => c.id), ["gift"]);
  assert.equal(findProducts("hoodie", catalog).strength, "exact");
});

test("browsing questions show real products, not gift cards", () => {
  const g = guidedSellingReply("show me something nice", catalog)!;
  assert.equal(g.items.length, 3);
  assert.ok(!g.items.some((c) => c.id === "gift"));
  assert.ok(guidedSellingReply("what do you sell", catalog));
});

test("an edited product is matched with its new words at once", () => {
  const list = [item("a", "Wool Beanie", "$20.00")];
  assert.equal(matchCatalogItems("beanie", list).length, 1);
  const edited = [item("a", "Wool Scarf", "$20.00")];
  assert.equal(matchCatalogItems("beanie", edited).length, 0);
  assert.equal(matchCatalogItems("scarf", edited)[0].title, "Wool Scarf");
  // A new list with the same products points at the caller's own objects.
  const copy = edited.map((c) => ({ ...c }));
  assert.equal(matchCatalogItems("scarf", copy)[0], copy[0]);
});

test("one shared word is not enough: the products must cover what was asked", () => {
  const shop = [item("esp", "House Espresso", "£9.50"), ...catalog];
  assert.equal(productFinderAnswer("Do you offer wholesale espresso machine servicing in Glasgow?", shop), null);
  assert.ok(productFinderAnswer("do you sell espresso", shop));
  // A word that changes the product must be on it; season and occasion words may be missing.
  assert.equal(productFinderAnswer("do you sell electric jackets", catalog), null);
  assert.equal(productFinderAnswer("do you buy used jackets", catalog), null);
  assert.ok(productFinderAnswer("looking for a coat for winter", catalog));
  // "What do you recommend for cold weather?" is a real question for the pages, not browsing.
  assert.equal(guidedSellingReply("What do you recommend for cold weather?", catalog), null);
  assert.ok(guidedSellingReply("what do you recommend?", catalog));
});
