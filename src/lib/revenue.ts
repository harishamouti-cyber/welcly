import type { SetupState } from "./types";

const ATTRIBUTION_WINDOW_MS = 48 * 60 * 60 * 1000;

export function parsePriceCents(
  priceRaw?: string | null,
  priceLabel?: string | null,
): number {
  const source = priceRaw || priceLabel || "";
  const cleaned = String(source).replace(/[^0-9.]/g, "");
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100);
}

export function extractCurrencySymbol(
  priceLabel?: string | null,
  fallback = "$",
): string {
  if (!priceLabel) return fallback;
  const match = priceLabel.trim().match(/^(CA\$|A\$|NZ\$|HK\$|S\$|US\$|MX\$|R\$|[$£€¥₹])/);
  return match?.[1] || fallback;
}

export function formatRevenue(cents: number, currency = "$"): string {
  const safe = Math.max(0, Math.round(cents || 0));
  const amount = safe / 100;
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: safe % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${currency || "$"}${formatted}`;
}

export function recordSalesEvent(
  current: SetupState | undefined,
  event: {
    kind: "product_click" | "add_to_cart";
    productId?: string;
    priceCents?: number;
    currency?: string;
  },
  nowMs = Date.now(),
): SetupState {
  const setup: SetupState = { ...(current || {}) };
  if (event.currency && !setup.sales_currency) {
    setup.sales_currency = event.currency;
  }
  if (event.kind === "product_click") {
    setup.sales_clicks = (setup.sales_clicks || 0) + 1;
    return setup;
  }

  setup.sales_carts = (setup.sales_carts || 0) + 1;
  const cents = Math.max(0, Math.round(event.priceCents || 0));
  if (cents > 0) {
    setup.sales_cart_value_cents = (setup.sales_cart_value_cents || 0) + cents;
  }
  const cutoff = nowMs - ATTRIBUTION_WINDOW_MS;
  const prev = Array.isArray(setup.recent_carted_ids) ? setup.recent_carted_ids : [];
  const kept = prev.filter((item) => {
    const ts = Date.parse(item.at);
    return Number.isFinite(ts) && ts >= cutoff;
  });
  if (event.productId) {
    kept.push({
      id: event.productId.replace(/^shopify-/, ""),
      price_cents: cents,
      at: new Date(nowMs).toISOString(),
    });
  }
  setup.recent_carted_ids = kept.slice(-50);
  return setup;
}

export type ShopifyOrderPayload = {
  id?: number | string;
  currency?: string;
  line_items?: Array<{
    product_id?: number | string | null;
    price?: string | number | null;
    quantity?: number | null;
  }>;
};

/**
 * Attributes a completed Shopify order when one or more purchased line items match
 * products added to cart through Welcly within the last 48 hours (zero shopper PII).
 */
export function attributeShopifyOrder(
  current: SetupState | undefined,
  order: ShopifyOrderPayload,
  nowMs = Date.now(),
): { setup: SetupState; matched: boolean; attributedCents: number } {
  const setup: SetupState = { ...(current || {}) };
  const orderId = order.id != null ? String(order.id) : "";
  const seenOrders = Array.isArray(setup.attributed_order_ids)
    ? setup.attributed_order_ids
    : [];
  if (orderId && seenOrders.includes(orderId)) {
    return { setup, matched: false, attributedCents: 0 };
  }

  const cutoff = nowMs - ATTRIBUTION_WINDOW_MS;
  const recent = (setup.recent_carted_ids || []).filter((item) => {
    const ts = Date.parse(item.at);
    return Number.isFinite(ts) && ts >= cutoff;
  });
  if (!recent.length) {
    return { setup, matched: false, attributedCents: 0 };
  }

  const recentIds = new Set(recent.map((r) => r.id.replace(/^shopify-/, "")));
  let attributedCents = 0;

  for (const line of order.line_items || []) {
    if (line.product_id == null) continue;
    const pid = String(line.product_id).replace(/^shopify-/, "");
    if (!recentIds.has(pid)) continue;
    const unitCents = parsePriceCents(
      line.price != null ? String(line.price) : null,
      null,
    );
    const qty = Math.max(1, Math.min(99, Number(line.quantity) || 1));
    attributedCents += unitCents * qty;
  }

  if (attributedCents <= 0) {
    return { setup, matched: false, attributedCents: 0 };
  }

  setup.sales_orders = (setup.sales_orders || 0) + 1;
  setup.sales_revenue_cents = (setup.sales_revenue_cents || 0) + attributedCents;
  if (orderId) {
    setup.attributed_order_ids = [...seenOrders, orderId].slice(-100);
  }
  setup.recent_carted_ids = recent;
  return { setup, matched: true, attributedCents };
}
