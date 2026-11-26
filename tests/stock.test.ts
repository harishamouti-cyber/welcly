import test from "node:test";
import assert from "node:assert/strict";
import { shopifyProductToItem, stockAnswer } from "../src/lib/catalog";

const at = "2026-11-20T10:00:00Z";
const parka = shopifyProductToItem(
  {
    id: 1,
    title: "Sage Sherpa Parka",
    handle: "sage-sherpa-parka",
    body_html: "<p>Warm parka.</p>",
    variants: [
      { title: "S", price: "89.00", available: false },
      { title: "M", price: "89.00", available: true },
      { title: "L", price: "89.00", available: true },
    ],
  } as never,
  "https://shop.test",
  at,
)!;
const mug = shopifyProductToItem(
  { id: 2, title: "Enamel Mug", handle: "enamel-mug", variants: [{ title: "Default Title", price: "14.00", available: false }] } as never,
  "https://shop.test",
  at,
)!;
const noData = shopifyProductToItem(
  { id: 3, title: "Gift Card", handle: "gift-card", variants: [{ title: "Default Title", price: "25.00" }] } as never,
  "https://shop.test",
  at,
)!;

test("stock is read from the store's public product data", () => {
  assert.equal(parka.available, true);
  assert.equal(parka.sold_out_options, "S");
  assert.equal(mug.available, false);
  assert.equal(noData.available, null);
});

test("stock questions get the product's real stock, with the date it was checked", () => {
  const catalog = [parka, mug, noData];
  assert.equal(stockAnswer("Is the sage parka in stock?", catalog, at)?.content, "Sage Sherpa Parka is in stock (checked 20 November). Sold out: S.");
  assert.equal(stockAnswer("is the enamel mug available", catalog, at)?.content, "Enamel Mug is sold out right now (checked 20 November).");
  // No stock data for that product, or not a stock question: no stock answer.
  assert.equal(stockAnswer("Is the gift card in stock?", catalog, at), null);
  assert.equal(stockAnswer("How much is the parka?", catalog, at), null);
});
