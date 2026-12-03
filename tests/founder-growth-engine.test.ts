import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  attributeShopifyOrder,
  extractCurrencySymbol,
  formatRevenue,
  parsePriceCents,
  recordSalesEvent,
} from "../src/lib/revenue";
import {
  accountPlan,
  canCreateChatbot,
  effectivePlan,
  messageLimit,
  PLAN_LIMITS,
} from "../src/lib/plans";
import { createShopifySubscriptionUrl, planAllowsHideBadge } from "../src/lib/billing";
import type { Shop } from "../src/lib/types";

test("revenue attribution records cart value, matches 48h Shopify orders, and prevents double counting", () => {
  assert.equal(parsePriceCents("129.50"), 12950);
  assert.equal(parsePriceCents(null, "£14.00"), 1400);
  assert.equal(extractCurrencySymbol("£14.00"), "£");
  assert.equal(formatRevenue(184050, "$"), "$1,840.50");
  assert.equal(formatRevenue(12900, "£"), "£129");

  const t0 = Date.parse("2026-11-30T10:00:00.000Z");
  let setup = recordSalesEvent(
    undefined,
    { kind: "product_click", productId: "shopify-777", currency: "$" },
    t0,
  );
  assert.equal(setup.sales_clicks, 1);

  setup = recordSalesEvent(
    setup,
    {
      kind: "add_to_cart",
      productId: "shopify-777",
      priceCents: 12900,
      currency: "$",
    },
    t0 + 60_000,
  );
  assert.equal(setup.sales_carts, 1);
  assert.equal(setup.sales_cart_value_cents, 12900);

  // An order from a shopper who never chatted is not counted, even with the same product.
  const untagged = attributeShopifyOrder(
    setup,
    { id: 9000, subtotal_price: "129.00", line_items: [{ product_id: 777, price: "129.00", quantity: 1 }] },
    t0 + 3600_000,
  );
  assert.equal(untagged.matched, false);

  // The widget tagged this shopper's cart while they chatted: the whole order counts.
  const tag = { name: "welcly_chat", value: "8d5bea86-e319-409f-88a9-7099b93cf983" };
  const firstOrder = attributeShopifyOrder(
    setup,
    { id: 9001, currency: "USD", subtotal_price: "298.00", note_attributes: [tag] },
    t0 + 3600_000,
  );
  assert.equal(firstOrder.matched, true);
  assert.equal(firstOrder.attributedCents, 29800);
  assert.equal(firstOrder.setup.chat_orders, 1);
  assert.equal(firstOrder.setup.chat_revenue_cents, 29800);

  // Duplicate webhook delivery for the same order ID must not double count.
  const dupOrder = attributeShopifyOrder(
    firstOrder.setup,
    { id: 9001, subtotal_price: "298.00", note_attributes: [tag] },
    t0 + 3700_000,
  );
  assert.equal(dupOrder.matched, false);
  assert.equal(dupOrder.setup.chat_revenue_cents, 29800);

  // A tag that is not a conversation id is ignored.
  const junk = attributeShopifyOrder(
    firstOrder.setup,
    { id: 9002, subtotal_price: "10.00", note_attributes: [{ name: "welcly_chat", value: "<script>" }] },
    t0 + 3800_000,
  );
  assert.equal(junk.matched, false);
});

test("tiered pricing supports Draft, Pro, Growth, and Scale limits and badge removal", () => {
  assert.equal(PLAN_LIMITS.draft.messages, 200);
  assert.equal(PLAN_LIMITS.pro.messages, 1000);
  assert.equal(PLAN_LIMITS.growth.chatbots, 10);
  assert.equal(PLAN_LIMITS.growth.messages, 5000);
  assert.equal(PLAN_LIMITS.scale.chatbots, 25);
  assert.equal(PLAN_LIMITS.scale.messages, 20000);

  assert.equal(effectivePlan("growth", "active"), "growth");
  assert.equal(effectivePlan("scale", "canceled"), "draft");
  assert.equal(
    accountPlan([
      { plan: "pro", plan_status: "active" },
      { plan: "growth", plan_status: "active" },
    ]),
    "growth",
  );
  assert.equal(messageLimit("growth"), 5000);
  assert.equal(
    canCreateChatbot([
      { plan: "growth", plan_status: "active" },
      { plan: "growth", plan_status: "active" },
      { plan: "growth", plan_status: "active" },
    ]).ok,
    true,
  );
  assert.equal(
    planAllowsHideBadge({ plan: "growth", plan_status: "active" } as Shop),
    true,
  );
  assert.equal(
    planAllowsHideBadge({ plan: "draft", plan_status: "inactive" } as Shop),
    false,
  );
});

test("Shopify Billing API adapter creates recurring subscription confirmation URL", async () => {
  let seenBody = "";
  const result = await createShopifySubscriptionUrl({
    domain: "demo-store.myshopify.com",
    accessToken: "shpat_test",
    shopSlug: "demo-store",
    plan: "growth",
    test: true,
    fetchImpl: (async (_url, init) => {
      seenBody = String(init?.body || "");
      return new Response(
        JSON.stringify({
          data: {
            appSubscriptionCreate: {
              confirmationUrl: "https://demo-store.myshopify.com/admin/charges/confirm",
              appSubscription: { id: "gid://shopify/AppSubscription/42" },
              userErrors: [],
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch,
  });
  assert.match(seenBody, /Welcly Growth/);
  assert.match(seenBody, /79\.00/);
  assert.equal(
    result.confirmationUrl,
    "https://demo-store.myshopify.com/admin/charges/confirm",
  );
  assert.equal(result.subscriptionId, "gid://shopify/AppSubscription/42");
});

test("Shopify app config declares mandatory GDPR compliance webhooks and vercel.json schedules keepalive", () => {
  const toml = readFileSync(
    path.join(process.cwd(), "integrations/shopify/shopify.app.toml"),
    "utf8",
  );
  assert.match(toml, /customers\/data_request/);
  assert.match(toml, /customers\/redact/);
  assert.match(toml, /shop\/redact/);
  assert.match(toml, /orders\/create/);

  const vercel = JSON.parse(
    readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"),
  ) as { crons?: Array<{ path: string; schedule: string }> };
  assert.ok(vercel.crons?.some((c) => c.path === "/api/cron/keepalive"));
});
