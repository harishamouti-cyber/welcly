import test from "node:test";
import assert from "node:assert/strict";
import { composeFallback, productSentence } from "../src/lib/answers";
import { matchCatalogItems, mergeCatalog, stripSiteSuffix } from "../src/lib/catalog";
import { isPasswordGate } from "../src/lib/crawl/runner";
import type { CatalogItem } from "../src/lib/types";

const item = (title: string, price: string): CatalogItem =>
  ({
    id: title,
    kind: "product",
    title,
    url: `https://shop.test/products/${title.toLowerCase().replace(/\W+/g, "-")}`,
    image: null,
    price,
    price_raw: price.replace(/[^0-9.]/g, ""),
    variant: null,
    description: null,
    fetched_at: "2026-11-19T00:00:00Z",
  }) as CatalogItem;

const catalog = [
  item("Sage Sherpa Parka", "$89.00"),
  item("The Collection Snowboard: Liquid", "$749.95"),
  item("The Complete Snowboard", "$699.95"),
  item("Chambray Blouse", "$42.00"),
  item("Wide-Leg Trousers", "$62.00"),
];

test("a named product does not drag in unrelated items through words like 'the'", () => {
  const hits = matchCatalogItems("How much is the Sage Sherpa Parka and what sizes?", catalog);
  assert.deepEqual(hits.map((h) => h.title), ["Sage Sherpa Parka"]);
});

test("a question made only of common words matches nothing", () => {
  assert.equal(matchCatalogItems("what do you have?", catalog).length, 0);
});

test("store name is taken off product titles, hyphenated names are kept", () => {
  assert.equal(stripSiteSuffix("Sage Sherpa Parka | rankpilot"), "Sage Sherpa Parka");
  assert.equal(stripSiteSuffix("T-Shirt - Blue"), "T-Shirt - Blue");
  const merged = mergeCatalog([], [item("Oxford Shirt | rankpilot", "$45.00")]);
  assert.equal(merged[0].title, "Oxford Shirt");
});

test("product reply is a sentence with price and sizes, not a raw catalog line", () => {
  const text = productSentence(catalog[0], [
    { content: "Product: Sage Sherpa Parka, options S · M · L · XL, price $89.00, tags clothing" },
  ]);
  assert.equal(text, "Sage Sherpa Parka is $89.00. It comes in S, M, L and XL.");
});

test("collection question lists the collection's products with prices", () => {
  const text = composeFallback(
    [{ content: "Collection: Women", title: "Women", url: "https://shop.test/collections/women" }],
    catalog,
    "Collection: Women\nChambray Blouse Regular price $42.00\nWide-Leg Trousers Regular price $62.00",
  );
  assert.equal(
    text,
    "The Women collection has 2 items: Chambray Blouse ($42.00), Wide-Leg Trousers ($62.00).",
  );
});

test("FAQ fallback keeps the answer, drops the question lines and repeats", () => {
  const faq =
    "Q: What are the shipping times?\nOrders ship within 2 days. We offer 30-day returns.";
  const text = composeFallback(
    [
      { content: faq, title: "A", url: "https://shop.test/a" },
      { content: faq, title: "B", url: "https://shop.test/b" },
    ],
    catalog,
  );
  assert.equal(text, "Orders ship within 2 days. We offer 30-day returns.");
});

test("Shopify's password screen is never treated as shop content", () => {
  assert.ok(isPasswordGate("This store is password protected. Use the password to enter the store."));
  assert.ok(isPasswordGate("anything", "https://shop.test/password"));
  assert.ok(!isPasswordGate("Our contact page: email hello@shop.test", "https://shop.test/pages/contact"));
});

import { answerCatalogQuery } from "../src/lib/catalog";
import { allowanceReply } from "../src/lib/answers";

const store = [
  item("The 3p Fulfilled Snowboard", "$2,629.95"),
  item("The Collection Snowboard: Hydrogen", "$600.00"),
  item("Snowboard Vendor Gift Card", "$10.00"),
  item("Placeholder Tee", "$0.00"),
  item("Selling Plans Ski Wax", "$9.95"),
  item("Classic Cotton Tee", "$24.00"),
];

test("cheapest snowboard skips gift cards and zero-price placeholders", () => {
  const a = answerCatalogQuery("Which snowboard is the cheapest?", store);
  assert.match(a!.content, /^The cheapest snowboard is The Collection Snowboard: Hydrogen \(\$600\.00\)/);
});

test("prices with a thousands comma are compared correctly", () => {
  const a = answerCatalogQuery("What is your most expensive item?", store);
  assert.match(a!.content, /The 3p Fulfilled Snowboard \(\$2,629\.95\)/);
  const over = answerCatalogQuery("snowboards over 1000?", store);
  assert.match(over!.content, /^1 item is over \$1000/);
});

test("under a price lists matching items with the shop's currency", () => {
  const a = answerCatalogQuery("Anything under $30?", store);
  assert.equal(a!.content, "2 items are under $30: Selling Plans Ski Wax ($9.95), Classic Cotton Tee ($24.00).");
});

test("ordinary questions are not treated as catalogue questions", () => {
  assert.equal(answerCatalogQuery("How much is the Denim Jacket?", store), null);
  assert.equal(answerCatalogQuery("What is your return policy?", store), null);
});

test("at the monthly limit the chatbot asks for an email instead of erroring", () => {
  const on = allowanceReply({ leads_enabled: true, booking_link: null });
  assert.equal(on.prompt, "email");
  assert.equal(on.unknown, true);
  const off = allowanceReply({ leads_enabled: false, booking_link: "https://cal.test/x" });
  assert.match(off.content, /cal\.test/);
  assert.equal(off.prompt, undefined);
});

test("composeFallback says each sentence once when retrieved passages overlap", () => {
  const url = "/shipping";
  const out = composeFallback([
    { url, title: "Shipping", content: "We ship to Canada. UK delivery costs £3.95." },
    { url, title: "Shipping", content: "UK delivery costs £3.95. Delivery to Canada costs £12." },
  ]);
  assert.equal(out.match(/UK delivery costs £3\.95\./g)?.length, 1);
  assert.match(out, /Delivery to Canada costs £12\./);
});
