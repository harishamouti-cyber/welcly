import assert from "node:assert/strict";
import { test } from "node:test";
import { addWatch, backInStock, liveVariants, restockEmail, RESTOCK_MAX, watchedProduct } from "../src/lib/restock";
import { stockReply } from "../src/lib/stock";
import type { CatalogItem, RestockWatch } from "../src/lib/types";

const item = (over: Partial<CatalogItem> = {}): CatalogItem => ({
  id: "p1", kind: "product", title: "Linen Shirt", url: "https://shop.test/products/linen-shirt",
  image: null, price: "£40", price_raw: "40", variant: null, description: null, fetched_at: "2026-12-01", ...over,
});
const watch = (over: Partial<RestockWatch> = {}): RestockWatch => ({
  lead: "l1", url: "https://shop.test/products/linen-shirt", title: "Linen Shirt", option: "M", at: new Date().toISOString(), ...over,
});

test("a sold-out size offers a back-in-stock watch; an in-stock size does not", () => {
  const variants = [{ title: "S", available: true }, { title: "M", available: false }];
  assert.deepEqual(stockReply(item(), ["M"], variants)?.restock, { url: item().url, title: "Linen Shirt", option: "M" });
  assert.equal(stockReply(item(), ["S"], variants)?.restock, undefined);
});

test("only the shop's own catalog products can be watched", () => {
  const catalog = [item()];
  assert.equal(watchedProduct("https://shop.test/products/linen-shirt/?utm=x", catalog)?.id, "p1");
  assert.equal(watchedProduct("https://evil.test/products/linen-shirt", catalog), null);
});

test("back in stock: live variants first, then the catalog's last check", () => {
  assert.equal(backInStock(watch(), [{ title: "M", available: true }], null), true);
  assert.equal(backInStock(watch(), [{ title: "M", available: false }, { title: "S", available: true }], null), false);
  assert.equal(backInStock(watch({ option: "Blue / M" }), [{ title: "Blue / M", available: true }], null), true);
  assert.equal(backInStock(watch(), null, item({ available: true, sold_out_options: "M, XL" })), false);
  assert.equal(backInStock(watch(), null, item({ available: true, sold_out_options: "XL" })), true);
  assert.equal(backInStock(watch(), null, item({ available: false })), false);
});

test("watch list drops expired entries and stays capped", () => {
  const old = watch({ lead: "old", at: "2020-01-01T00:00:00Z" });
  assert.deepEqual(addWatch([old], watch()).map((w) => w.lead), ["l1"]);
  const many = Array.from({ length: RESTOCK_MAX }, (_, i) => watch({ lead: String(i) }));
  assert.equal(addWatch(many, watch({ lead: "new" })).length, RESTOCK_MAX);
});

test("email names the product, links to it and escapes HTML", () => {
  const mail = restockEmail({ shopName: "Mae & Co", botName: "Mae", watch: watch({ title: "<b>Shirt</b>" }) });
  assert.match(mail.subject, /Back in stock at Mae & Co/);
  assert.match(mail.text, /https:\/\/shop\.test\/products\/linen-shirt/);
  assert.ok(!mail.html.includes("<b>Shirt</b>"));
});

test("live variants come from the product's .js data", async () => {
  const fetcher = async (u: URL) => {
    assert.equal(u.pathname, "/products/linen-shirt.js");
    return { ok: true, json: async () => ({ variants: [{ title: "M", available: true }, { title: 3 }] }) };
  };
  assert.deepEqual(await liveVariants(item().url, fetcher), [{ title: "M", available: true }]);
  assert.equal(await liveVariants("https://shop.test/about", fetcher), null);
});
