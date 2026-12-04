/**
 * Return requests from the chat, checked against the shop's own orders (Shopify or WooCommerce,
 * when connected) so the owner sees at once whether the order is real and where it stands.
 * The result goes only to the owner, never back to the shopper.
 */
import type { Shop } from "./types";
import { getShopifyToken, getShopSecrets } from "./secrets";
import { lookupOrder, normalizeOrderNumber } from "./shopify-orders";
import { lookupWooOrder } from "./woo-orders";
import { fetchShopApi } from "./crawler";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** "Return / exchange request\nOrder: #1001\n…" → "1001". Null when not a return with an order. */
export function returnOrderRef(note: string) {
  if (!/^Return \/ exchange request/i.test(note)) return null;
  const ref = note.match(/^Order:\s*(.+)$/im)?.[1] || "";
  return normalizeOrderNumber(ref);
}

/** One line for the owner, or null when no store is connected or the check failed. */
export async function checkReturnOrder(
  shop: Pick<Shop, "id" | "shopify_domain">,
  note: string,
  email: string,
  fetchImpl?: Fetch,
): Promise<string | null> {
  const order = returnOrderRef(note);
  if (!order) return null;
  try {
    const token = shop.shopify_domain ? await getShopifyToken(shop.id) : null;
    const woo = token ? undefined : (await getShopSecrets(shop.id)).woo;
    if (!token && !woo) return null;
    const result = token
      ? await lookupOrder({ domain: shop.shopify_domain!, token, orderNumber: order, email, fetchImpl })
      : await lookupWooOrder({ creds: woo!, orderNumber: order, email, fetchImpl: (fetchImpl || ((u: URL, i?: { headers?: Record<string, string> }) => fetchShopApi(u, i))) as never });
    return result.found
      ? `Order check: matches a real order with this email. ${result.reply.replace(/\n/g, " ")}`
      : `Order check: no order ${order} with this email. Ask the shopper for the email used at checkout.`;
  } catch {
    return null;
  }
}
