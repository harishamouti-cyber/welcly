import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

const creds = { site: "https://shop.example", key: "ck_" + "a".repeat(40), secret: "cs_" + "b".repeat(40) };
const order = (over: Record<string, unknown> = {}) => ({ id: 812, order_key: "wc_order_AbC123xyz", status: "processing", total: "64.50", currency: "GBP", date_created: "2026-12-04T09:00:00", ...over });
const fetchWith = (o: unknown) => (async () => new Response(JSON.stringify(o), { status: 200 })) as never;
const now = Date.parse("2026-12-04T12:00:00Z");

test("WooCommerce sale counted only when the shop's own store confirms it", async () => {
  const { verifiedWooSale } = await import("../src/lib/woo-orders");
  const ok = await verifiedWooSale({ creds, orderId: "812", orderKey: "wc_order_AbC123xyz", fetchImpl: fetchWith(order()), nowMs: now });
  assert.deepEqual(ok, { id: "woo-812", total: "64.50", currency: "GBP" });
  assert.equal(await verifiedWooSale({ creds, orderId: "812", orderKey: "wc_order_WRONGkey1", fetchImpl: fetchWith(order()), nowMs: now }), null, "wrong order key");
  assert.equal(await verifiedWooSale({ creds, orderId: "812", orderKey: "wc_order_AbC123xyz", fetchImpl: fetchWith(order({ date_created: "2026-11-20T09:00:00" })), nowMs: now }), null, "old order");
  assert.equal(await verifiedWooSale({ creds, orderId: "812", orderKey: "wc_order_AbC123xyz", fetchImpl: fetchWith(order({ status: "cancelled" })), nowMs: now }), null, "cancelled");
  assert.equal(await verifiedWooSale({ creds, orderId: "8x", orderKey: "wc_order_AbC123xyz", fetchImpl: fetchWith(order()), nowMs: now }), null, "bad id");
});

test("a Woo sale is counted once, through the same attribution as Shopify", async () => {
  const { attributeShopifyOrder } = await import("../src/lib/revenue");
  const payload = { id: "woo-812", currency: "GBP", total_price: "64.50", note_attributes: [{ name: "welcly_chat", value: "8f14e45f-ceea-467a-9575-6f1d0b6d6a11" }] };
  const first = attributeShopifyOrder({}, payload);
  assert.equal(first.attributedCents, 6450);
  assert.equal(first.setup.sales_currency, "£");
  assert.equal(attributeShopifyOrder(first.setup, payload).matched, false, "same order twice");
});

test("the widget reports a Woo thank-you page and stays within its size budget", async () => {
  const { GET } = await import("../src/app/embed.js/route");
  const js = await (await (GET as () => Promise<Response>)()).text();
  assert.match(js, /order-received/);
  assert.match(js, /\/sale'/);
  assert.ok(Buffer.byteLength(js) < 9728);
});
