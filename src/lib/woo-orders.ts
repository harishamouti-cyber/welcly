/**
 * Read-only WooCommerce order lookup for the chatbot, the same rules as Shopify's
 * (shopify-orders.ts): the visitor gives an order number AND the email on the order, both must
 * match, and a wrong pair gets the same reply as a missing order, so nothing can be discovered by
 * guessing. Uses a WooCommerce REST API key the owner created with Read permission, stored
 * encrypted; it never reaches the browser.
 */
import { NOT_FOUND_REPLY, normalizeOrderNumber } from "./shopify-orders";

type FetchLike = (url: URL, init: { headers: Record<string, string> }) => Promise<Response>;

export type WooCreds = { site: string; key: string; secret: string };

type WooOrder = {
  id?: number;
  number?: string | number;
  status?: string;
  date_created?: string;
  billing?: { email?: string | null };
  meta_data?: Array<{ key?: string; value?: unknown }>;
};

/** "https://shop.example/anything" → "https://shop.example". Only https sites. */
export function wooBase(site: string) {
  try {
    const u = new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`);
    if (u.protocol !== "https:") return null;
    return u.origin;
  } catch {
    return null;
  }
}

/** Keys WooCommerce makes look like ck_… and cs_… followed by 40 hex characters. */
export function validWooKeys(key: string, secret: string) {
  return /^ck_[a-f0-9]{40}$/i.test(key.trim()) && /^cs_[a-f0-9]{40}$/i.test(secret.trim());
}

function auth(creds: WooCreds) {
  return `Basic ${Buffer.from(`${creds.key.trim()}:${creds.secret.trim()}`).toString("base64")}`;
}

async function getJson<T>(creds: WooCreds, path: string, fetchImpl: FetchLike): Promise<T | null> {
  const base = wooBase(creds.site);
  if (!base) throw Object.assign(new Error("The store address must use https."), { code: "site" });
  const res = await fetchImpl(new URL(`/wp-json/wc/v3/${path}`, base), {
    headers: { Authorization: auth(creds), Accept: "application/json" },
  });
  if (res.status === 401) throw Object.assign(new Error("WooCommerce rejected the key."), { code: "auth" });
  if (res.status === 403) throw Object.assign(new Error("The key cannot read orders."), { code: "scope" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`WooCommerce returned ${res.status}.`);
  return (await res.json()) as T;
}

/** Checks the key works and can read orders. */
export async function verifyWooConnection(creds: WooCreds, fetchImpl: FetchLike) {
  const rows = await getJson<unknown[]>(creds, "orders?per_page=1", fetchImpl);
  if (rows === null)
    throw Object.assign(new Error("No WooCommerce API at that address."), { code: "site" });
  return true;
}

const STATES: Record<string, string> = {
  pending: "is waiting for payment",
  processing: "is paid and being prepared",
  "on-hold": "is on hold, waiting for the shop to confirm payment",
  completed: "is complete and has been sent",
  cancelled: "was cancelled",
  refunded: "was refunded",
  failed: "did not go through (the payment failed)",
  "checkout-draft": "was not finished at checkout",
};

/** Tracking added by the WooCommerce Shipment Tracking extension, when the shop uses it. */
function trackingOf(order: WooOrder) {
  const meta = (order.meta_data || []).find((m) => m.key === "_wc_shipment_tracking_items");
  const items = Array.isArray(meta?.value) ? (meta!.value as Array<Record<string, unknown>>) : [];
  const t = items.find((i) => i && (i.tracking_number || i.custom_tracking_link));
  if (!t) return null;
  const company = String(t.custom_tracking_provider || t.tracking_provider || "").trim();
  const number = String(t.tracking_number || "").trim();
  const link = String(t.custom_tracking_link || "").trim();
  return { company, number, url: /^https:\/\//i.test(link) ? link : "" };
}

/** Plain sentence about an order the visitor proved is theirs. */
export function describeWooOrder(order: WooOrder) {
  const name = `#${order.number ?? order.id}`;
  const created = order.date_created ? new Date(`${order.date_created.replace(/Z?$/, "")}Z`) : null;
  const date =
    created && !Number.isNaN(created.getTime())
      ? `, placed ${created.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}`
      : "";
  const status = (order.status || "").toLowerCase();
  const state = STATES[status] || `has the status “${status.replace(/-/g, " ") || "unknown"}”`;
  const lines = [`Order ${name}${date}, ${state}.`];
  const tracking = trackingOf(order);
  if (tracking)
    lines.push(
      `Tracking${tracking.company ? ` with ${tracking.company}` : ""}: ${tracking.number}${tracking.url ? ` ${tracking.url}` : ""}`.trim(),
    );
  return lines.join("\n");
}

export async function lookupWooOrder(input: {
  creds: WooCreds;
  orderNumber: string;
  email: string;
  fetchImpl: FetchLike;
}): Promise<{ found: boolean; reply: string }> {
  const number = normalizeOrderNumber(input.orderNumber);
  const email = input.email.trim().toLowerCase();
  if (!number || !email.includes("@")) return { found: false, reply: NOT_FOUND_REPLY };
  const matches = (o: WooOrder | null) =>
    Boolean(
      o &&
        normalizeOrderNumber(String(o.number ?? o.id)) === number &&
        (o.billing?.email || "").trim().toLowerCase() === email,
    );
  // Most stores: the order number is the order ID.
  const direct = await getJson<WooOrder>(input.creds, `orders/${number}`, input.fetchImpl);
  if (matches(direct)) return { found: true, reply: describeWooOrder(direct!) };
  // Stores with custom order numbers: search, then match the number exactly.
  const found = await getJson<WooOrder[]>(
    input.creds,
    `orders?search=${encodeURIComponent(number)}&per_page=10`,
    input.fetchImpl,
  );
  const order = (found || []).find(matches);
  return order ? { found: true, reply: describeWooOrder(order) } : { found: false, reply: NOT_FOUND_REPLY };
}

/**
 * A WooCommerce order a shopper just placed, checked with the shop's own key: the order key from
 * the thank-you page address must match (so only the buyer's page can report it) and the order
 * must be under 2 days old. Null otherwise.
 */
export async function verifiedWooSale(input: { creds: WooCreds; orderId: string; orderKey: string; fetchImpl?: FetchLike; nowMs?: number }) {
  if (!/^\d{1,12}$/.test(input.orderId) || !/^wc_order_[A-Za-z0-9]{4,40}$/.test(input.orderKey)) return null;
  const o = await getJson<WooOrder & { order_key?: string; total?: string; currency?: string }>(
    input.creds,
    `orders/${input.orderId}`,
    input.fetchImpl || fetch,
  );
  if (!o || o.order_key !== input.orderKey || /cancelled|failed|refunded/.test(o.status || "")) return null;
  const at = Date.parse(o.date_created ? `${o.date_created.replace(/Z?$/, "")}Z` : "");
  if (!Number.isFinite(at) || (input.nowMs ?? Date.now()) - at > 2 * 86400_000) return null;
  return { id: `woo-${o.id ?? input.orderId}`, total: String(o.total ?? ""), currency: o.currency || "" };
}
