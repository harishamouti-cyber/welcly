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
  subtotal_price?: string | number | null;
  current_subtotal_price?: string | number | null;
  total_price?: string | number | null;
  /** Cart attributes copied onto the order; Welcly's widget sets `welcly_chat` when the shopper chats. */
  note_attributes?: Array<{ name?: string; value?: string | null }>;
  line_items?: Array<{
    product_id?: number | string | null;
    price?: string | number | null;
    quantity?: number | null;
  }>;
};

/** The chat conversation that tagged this order's cart, or null when the shopper never chatted. */
export function chatTagOf(order: ShopifyOrderPayload) {
  const tag = (order.note_attributes || []).find((a) => a?.name === "welcly_chat");
  const value = String(tag?.value || "").trim();
  return /^[0-9a-f-]{8,64}$/i.test(value) ? value : null;
}

const CURRENCY: Record<string, string> = { USD: "$", GBP: "£", EUR: "€", CAD: "CA$", AUD: "A$", NZD: "NZ$", INR: "₹", JPY: "¥", PKR: "Rs " };

/**
 * Counts a completed Shopify order as a sale after chatting only when its cart was tagged by the
 * widget during a chat (cart attribute `welcly_chat`). No guessing from product overlap: an order
 * from someone who never chatted is never counted, and the same order is counted once.
 */
export function attributeShopifyOrder(
  current: SetupState | undefined,
  order: ShopifyOrderPayload,
  nowMs = Date.now(),
): { setup: SetupState; matched: boolean; attributedCents: number } {
  const setup: SetupState = { ...(current || {}) };
  const orderId = order.id != null ? String(order.id) : "";
  const seen = Array.isArray(setup.attributed_order_ids) ? setup.attributed_order_ids : [];
  const conversation = chatTagOf(order);
  if (!conversation || !orderId || seen.includes(orderId))
    return { setup, matched: false, attributedCents: 0 };
  const cents = parsePriceCents(
    String(order.current_subtotal_price ?? order.subtotal_price ?? order.total_price ?? ""),
    null,
  );
  if (cents <= 0) return { setup, matched: false, attributedCents: 0 };
  if (!setup.sales_currency && order.currency)
    setup.sales_currency = CURRENCY[order.currency.toUpperCase()] || `${order.currency.toUpperCase()} `;
  setup.chat_orders = (setup.chat_orders || 0) + 1;
  setup.chat_revenue_cents = (setup.chat_revenue_cents || 0) + cents;
  setup.attributed_order_ids = [...seen, orderId].slice(-200);
  setup.attributed_orders = [
    ...(setup.attributed_orders || []),
    { id: orderId, cents, at: new Date(nowMs).toISOString(), conversation },
  ].slice(-200);
  return { setup, matched: true, attributedCents: cents };
}

/** Sales after chatting since a moment (for the weekly email). */
export function attributedSince(setup: SetupState | undefined, sinceMs: number) {
  const rows = (setup?.attributed_orders || []).filter((o) => Date.parse(o.at) >= sinceMs);
  return { orders: rows.length, cents: rows.reduce((n, o) => n + (o.cents || 0), 0) };
}

/** Sales after chatting in the last 30 days (Studio's "pays for itself" line). */
export function lastMonthSales(setup: SetupState | undefined) {
  return attributedSince(setup, Date.now() - 30 * 86400_000);
}
