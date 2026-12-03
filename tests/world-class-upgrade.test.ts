import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { contrastInk, contrastRatio } from "../src/lib/contrast";
import {
  applyShopifyProductWebhook,
  buildShopifyAuthorizeUrl,
  createOAuthState,
  verifyOAuthState,
  verifyShopifyOAuthHmac,
  verifyShopifyWebhookHmac,
} from "../src/lib/shopify-oauth";
import { GET as embedJs } from "../src/app/embed.js/route";
import type { CatalogItem } from "../src/lib/types";

test("WCAG contrast helper guarantees readable ink on light and dark brand colors", () => {
  assert.equal(contrastInk("#2438A8"), "#FFFFFF");
  assert.equal(contrastInk("#121733"), "#FFFFFF");
  assert.equal(contrastInk("#F5E050"), "#121733");
  assert.equal(contrastInk("#FFFFFF"), "#121733");
  for (const hex of ["#2438A8", "#121733", "#F5E050", "#E3B341"]) {
    const ink = contrastInk(hex);
    assert.ok(
      contrastRatio(hex, ink) >= 4.5,
      `Expected >= 4.5:1 contrast for ${hex} with ${ink}`,
    );
  }
  for (const hex of ["#1F8A4C", "#F97316"]) {
    const ink = contrastInk(hex);
    assert.equal(
      contrastRatio(hex, ink),
      Math.max(contrastRatio(hex, "#FFFFFF"), contrastRatio(hex, "#121733")),
    );
  }
});

test("embed.js includes edge cache headers, mobile sheet, AJAX cart bridge, and stays compact", async () => {
  const res = await embedJs();
  const body = await res.text();
  const cc = res.headers.get("cache-control") || "";
  assert.match(cc, /s-maxage=3600/);
  assert.match(cc, /stale-while-revalidate=86400/);
  assert.ok(Buffer.byteLength(body, "utf8") < 8192, `embed.js too large: ${body.length}`);
  assert.match(body, /@media\(max-width:640px\)/);
  assert.match(body, /\/cart\/add\.js/);
  assert.match(body, /welclyCartResult/);
  assert.match(body, /popstate/);
});

test("Shopify OAuth state signing verifies valid state and rejects tampering", () => {
  const state = createOAuthState("northbank", "northbank.myshopify.com");
  const verified = verifyOAuthState(state);
  assert.deepEqual(verified, { slug: "northbank", domain: "northbank.myshopify.com" });
  assert.equal(verifyOAuthState(`${state}x`), null);
  assert.equal(verifyOAuthState("invalid"), null);

  const authUrl = buildShopifyAuthorizeUrl({
    domain: "northbank.myshopify.com",
    state,
    redirectUri: "https://welcly.vercel.app/api/shops/northbank/shopify/callback",
    clientId: "client_123",
  });
  const parsed = new URL(authUrl);
  assert.equal(parsed.origin, "https://northbank.myshopify.com");
  assert.equal(parsed.searchParams.get("scope"), "read_orders,read_products");
  assert.equal(parsed.searchParams.get("client_id"), "client_123");
});

test("Shopify OAuth and webhook HMAC checks validate signatures in constant time", () => {
  const secret = "shpss_test_secret_123";
  const params = new URLSearchParams({
    code: "abc123",
    shop: "northbank.myshopify.com",
    state: "state_xyz",
    timestamp: "1795984000",
  });
  const canonical = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const validHmac = createHmac("sha256", secret).update(canonical).digest("hex");
  params.set("hmac", validHmac);
  assert.equal(verifyShopifyOAuthHmac(params, secret), true);
  params.set("hmac", "0".repeat(validHmac.length));
  assert.equal(verifyShopifyOAuthHmac(params, secret), false);

  const rawBody = JSON.stringify({ id: 99, title: "Winter Espresso" });
  const webhookHmac = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  assert.equal(verifyShopifyWebhookHmac(rawBody, webhookHmac, secret), true);
  assert.equal(verifyShopifyWebhookHmac(rawBody, "bad-hmac", secret), false);
});

test("Shopify real-time product webhooks update price/stock and handle deletion", () => {
  const existing: CatalogItem[] = [
    {
      id: "shopify-101",
      kind: "product",
      title: "House Espresso",
      url: "https://northbank.example/products/house-espresso",
      image: null,
      price: "£12.00",
      price_raw: "12.00",
      variant: "250g",
      description: "Rich espresso.",
      fetched_at: "2026-11-29T00:00:00Z",
      available: true,
      variant_id: "555",
    },
  ];

  const updated = applyShopifyProductWebhook(
    existing,
    "products/update",
    {
      id: 101,
      title: "House Espresso Blend",
      handle: "house-espresso",
      body_html: "<p>Freshly roasted.</p>",
      variants: [
        { id: 555, title: "250g", price: "14.50", inventory_management: "shopify", inventory_quantity: 0 },
        { id: 556, title: "1kg", price: "42.00", inventory_management: "shopify", inventory_quantity: 5 },
      ],
    },
    "https://northbank.example",
  );
  assert.equal(updated.length, 1);
  assert.equal(updated[0].title, "House Espresso Blend");
  assert.equal(updated[0].price, "£14.50");
  assert.equal(updated[0].available, true);
  assert.equal(updated[0].variant_id, "556");
  assert.equal(updated[0].sold_out_options, "250g");

  const deleted = applyShopifyProductWebhook(
    updated,
    "products/delete",
    { id: 101 },
    "https://northbank.example",
  );
  assert.equal(deleted.length, 0);
});
