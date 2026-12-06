import test from "node:test";
import assert from "node:assert/strict";
import { shopifyProductToItem } from "../src/lib/catalog";
import { withChosenVariant } from "../src/components/catalog-cards";

const product = {
  id: 9,
  title: "Essential Hoodie",
  handle: "essential-hoodie",
  body_html: "<p>Brushed fleece.</p>",
  options: [{ name: "Size", values: ["S", "M", "L"] }],
  variants: [
    { id: 101, title: "S", price: "48.00", available: false },
    { id: 102, title: "M", price: "48.00", available: true },
    { id: 103, title: "L", price: "52.00", available: true },
  ],
};

test("a Shopify product keeps every option a shopper can pick", () => {
  const item = shopifyProductToItem(product as never, "https://shop.test", "2026-12-06", "GBP")!;
  assert.equal(item.variant_id, "102"); // first one in stock
  assert.deepEqual(item.variants?.map((v) => [v.id, v.title, v.available]), [
    ["101", "S", false],
    ["102", "M", true],
    ["103", "L", true],
  ]);
  assert.equal(item.variants?.[2].price, "£52.00");
});

test("a product with one option has no picker", () => {
  const one = { ...product, variants: [{ id: 5, title: "Default Title", price: "10.00", available: true }] };
  assert.equal(shopifyProductToItem(one as never, "https://shop.test", "x", "GBP")!.variants, null);
});

test("picking an option changes what Add to cart adds, its price and stock", () => {
  const item = shopifyProductToItem(product as never, "https://shop.test", "x", "GBP")!;
  const large = withChosenVariant(item, "103");
  assert.equal(large.variant_id, "103");
  assert.equal(large.price, "£52.00");
  assert.equal(large.available, true);
  const small = withChosenVariant(item, "101");
  assert.equal(small.available, false);
  // Nothing picked yet: the first option in stock.
  assert.equal(withChosenVariant(item).variant_id, "102");
  // An old catalog without options is left as it is.
  const old = { ...item, variants: undefined };
  assert.equal(withChosenVariant(old, "103"), old);
});
