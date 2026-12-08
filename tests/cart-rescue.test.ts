import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

import {
  buildCartRescueUpsell,
  cartRescueChatAnswer,
  extractFreeShippingThreshold,
} from "../src/lib/cart-rescue";
import { GET as embedJs } from "../src/app/embed.js/route";
import type { CatalogItem, SourcePage } from "../src/lib/types";

const page = (url: string, title: string, text: string): SourcePage => ({
  id: url,
  shop_id: "shop-1",
  url,
  title,
  text,
  fetched_at: "2026-12-08T00:00:00Z",
});

const product = (
  id: string,
  title: string,
  price: string,
  opts: { available?: boolean; variant_id?: string; image?: string } = {},
): CatalogItem => ({
  id,
  kind: "product",
  title,
  url: `https://northbank.example/products/${id}`,
  price,
  price_raw: price.replace(/[^0-9.]/g, ""),
  available: opts.available ?? true,
  variant_id: opts.variant_id,
  image: opts.image ?? null,
  variant: null,
  description: null,
  fetched_at: "2026-12-08T00:00:00Z",
});

test("extractFreeShippingThreshold parses real shipping thresholds across currencies and ignores false positives", () => {
  const usd = extractFreeShippingThreshold([
    page("https://northbank.example/products/mug", "Mug", "Great ceramic mug for $24."),
    page(
      "https://northbank.example/shipping",
      "Shipping Policy",
      "Standard shipping is $6. Free shipping on orders over $75. Free returns over $50.",
    ),
  ]);
  assert.ok(usd);
  assert.equal(usd!.amount, 75);
  assert.equal(usd!.symbol, "$");
  assert.equal(usd!.sourceUrl, "https://northbank.example/shipping");

  const gbp = extractFreeShippingThreshold([
    page("https://northbank.example/delivery", "Delivery", "Orders £50 and over ship free across the UK."),
  ]);
  assert.ok(gbp);
  assert.equal(gbp!.amount, 50);
  assert.equal(gbp!.currency, "GBP");
  assert.equal(gbp!.symbol, "£");

  const eur = extractFreeShippingThreshold([
    page("https://northbank.example/faq", "FAQ", "Spend €60 or more for complimentary shipping."),
  ]);
  assert.ok(eur);
  assert.equal(eur!.amount, 60);
  assert.equal(eur!.currency, "EUR");
  assert.equal(eur!.symbol, "€");

  // False positives: free shipping on all orders (no threshold), free returns, flat shipping fee.
  const none = extractFreeShippingThreshold([
    page(
      "https://northbank.example/shipping",
      "Shipping",
      "We offer free shipping on all orders! Express shipping is $15. Free returns over $50.",
    ),
  ]);
  assert.equal(none, null);
});

test("buildCartRescueUpsell computes exact $14 gap and picks 2 real in-stock add-ons under $20", () => {
  const pages = [
    page(
      "https://northbank.example/shipping",
      "Shipping Policy",
      "Free shipping on orders over $75.",
    ),
  ];
  const catalog: CatalogItem[] = [
    product("candle", "Soy Travel Candle", "$16", { variant_id: "101", image: "https://northbank.example/candle.jpg" }),
    product("coasters", "Cork Coaster Set", "$18", { variant_id: "102" }),
    product("sold-out", "Mini Espresso Cup", "$15", { available: false, variant_id: "103" }),
    product("in-cart", "Ceramic Mug", "$19", { variant_id: "104" }),
    product("too-cheap", "Sticker Pack", "$6", { variant_id: "105" }),
    product("too-expensive", "Wool Blanket", "$120", { variant_id: "106" }),
    product("teapot", "Stoneware Teapot", "$61", { variant_id: "107" }),
  ];

  // Cart is $61.00 (6100 cents) -> $14 away from $75 free shipping.
  const upsell = buildCartRescueUpsell({
    pages,
    catalog,
    cart: {
      total: 6100,
      currency: "USD",
      items: ["Stoneware Teapot", "Ceramic Mug"],
    },
  });

  assert.ok(upsell);
  assert.equal(upsell!.gap, 14);
  assert.equal(upsell!.threshold, 75);
  assert.equal(upsell!.underCap, 20);
  assert.equal(
    upsell!.message,
    "You're $14 away from free shipping — here are 2 in-stock add-ons under $20.",
  );
  assert.deepEqual(
    upsell!.items.map((i) => i.id),
    ["candle", "coasters"],
  );
  assert.equal(upsell!.source.url, "https://northbank.example/shipping");
});

test("buildCartRescueUpsell respects $10-$25 gap window, already-qualified carts, and currency safety", () => {
  const pages = [
    page("https://northbank.example/shipping", "Shipping", "Free UK delivery on orders over £50."),
  ];
  const catalog = [
    product("socks", "Merino Socks", "£15", { variant_id: "201" }),
    product("beanie", "Ribbed Beanie", "£22", { variant_id: "202" }),
  ];

  // Already qualifies (£52 >= £50) -> null
  assert.equal(
    buildCartRescueUpsell({ pages, catalog, cart: { total: 5200, currency: "GBP" } }),
    null,
  );
  // Gap too small (£5 < £10 default minGap) -> null
  assert.equal(
    buildCartRescueUpsell({ pages, catalog, cart: { total: 4500, currency: "GBP" } }),
    null,
  );
  // Gap too large (£35 > £25 default maxGap) -> null
  assert.equal(
    buildCartRescueUpsell({ pages, catalog, cart: { total: 1500, currency: "GBP" } }),
    null,
  );
  // Currency mismatch (USD cart vs GBP threshold) -> null
  assert.equal(
    buildCartRescueUpsell({ pages, catalog, cart: { total: 3600, currency: "USD" } }),
    null,
  );
  // Exact match (£36 -> £14 away from £50) -> returns both items in GBP
  const ok = buildCartRescueUpsell({ pages, catalog, cart: { total: 3600, currency: "GBP" } });
  assert.ok(ok);
  assert.equal(ok!.message, "You're £14 away from free shipping — here are 2 in-stock add-ons under £25.");
});

test("cartRescueChatAnswer handles direct free-shipping chat questions deterministically", () => {
  const pages = [
    page("https://northbank.example/shipping", "Shipping", "Free shipping on orders over $75."),
  ];
  const catalog = [
    product("candle", "Soy Travel Candle", "$16", { variant_id: "101" }),
    product("coasters", "Cork Coaster Set", "$18", { variant_id: "102" }),
  ];

  const below = cartRescueChatAnswer(
    "What can I add to get free shipping?",
    pages,
    catalog,
    { total: 6100, currency: "USD", items: ["Teapot"] },
  );
  assert.ok(below);
  assert.match(below!.content, /You're \$14 away from free shipping/);
  assert.equal(below!.items.length, 2);

  const qualified = cartRescueChatAnswer(
    "Do I qualify for free shipping?",
    pages,
    catalog,
    { total: 8200, currency: "USD", items: ["Teapot"] },
  );
  assert.ok(qualified);
  assert.match(qualified!.content, /already qualifies for free shipping/);
  assert.equal(qualified!.items.length, 0);
});

test("embed.js bridges live cart via welclyCart postMessage and stays under 9,728 bytes", async () => {
  const res = await embedJs();
  const body = await res.text();
  const bytes = Buffer.byteLength(body, "utf8");
  assert.ok(bytes < 9728, `embed.js too large: ${bytes} bytes (limit 9728)`);
  assert.match(body, /welclyCart/);
});
