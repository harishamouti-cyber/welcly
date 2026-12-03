/**
 * Abandoned-cart follow-up: ONE helpful email to a shopper who chatted, agreed to be contacted,
 * and left items in their cart. Never after an order, never twice, only when the owner turned it
 * on, and only between 3 hours and 3 days after the cart was last seen.
 */
import type { CartSummary } from "./types";

export const WAIT_MS = 3 * 3600_000;
export const GIVE_UP_MS = 72 * 3600_000;

export type CartCandidate = {
  cart: CartSummary | null | undefined;
  cart_at: string | null | undefined;
  cart_reminded_at: string | null | undefined;
  converted_at: string | null | undefined;
  handoff_email: string | null | undefined;
};

/** Whether this conversation should get the one follow-up email now. */
export function dueForFollowup(c: CartCandidate, now = Date.now()) {
  if (!c.cart || !c.cart.items?.length || !c.handoff_email) return false;
  if (c.cart_reminded_at || c.converted_at) return false;
  const at = Date.parse(c.cart_at || "");
  if (!Number.isFinite(at)) return false;
  const age = now - at;
  return age >= WAIT_MS && age <= GIVE_UP_MS;
}

/** Cleans what the shop's page reports: at most 20 items, short titles, safe numbers, own cart link. */
export function cleanCart(input: {
  platform: string;
  items: Array<{ title?: unknown; quantity?: unknown }>;
  total?: unknown;
  currency?: unknown;
  cart_url?: unknown;
}, siteUrl: string): CartSummary | null {
  const items = (Array.isArray(input.items) ? input.items : [])
    .map((i) => ({
      title: String(i?.title ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 120),
      quantity: Math.max(1, Math.min(99, Math.floor(Number(i?.quantity) || 1))),
    }))
    .filter((i) => i.title)
    .slice(0, 20);
  if (!items.length) return null;
  const total = Number(input.total);
  let cartUrl = "";
  try {
    const site = new URL(siteUrl);
    const u = new URL(String(input.cart_url || "/cart"), site.origin);
    // Only ever a link back to the shop's own site.
    cartUrl = u.hostname.replace(/^www\./, "") === site.hostname.replace(/^www\./, "") ? u.href : `${site.origin}/cart`;
  } catch {
    cartUrl = "";
  }
  return {
    platform: input.platform === "woocommerce" ? "woocommerce" : "shopify",
    items,
    total: Number.isFinite(total) && total >= 0 ? Math.round(total) : null,
    currency: typeof input.currency === "string" && /^[A-Z]{3}$/.test(input.currency) ? input.currency : null,
    cart_url: cartUrl,
  };
}

function money(minor: number | null, currency: string | null) {
  if (minor == null || !currency) return null;
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
  } catch {
    return null;
  }
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** The email itself: from the shop, about their cart, with a way back and a clear reason why. */
export function followupEmail(input: { shopName: string; botName: string; siteUrl: string; cart: CartSummary }) {
  const { shopName, botName, cart } = input;
  const total = money(cart.total, cart.currency);
  const list = cart.items.map((i) => `${i.quantity > 1 ? `${i.quantity} × ` : ""}${i.title}`);
  const subject = `Still thinking it over? Your ${shopName} cart is saved`;
  const why = `You’re getting this one email because you chatted with ${botName} on ${shopName}’s website and agreed to be contacted. We won’t send another about this cart.`;
  const text = [
    `Hi,`,
    ``,
    `You left ${list.length === 1 ? "this" : "these"} in your cart at ${shopName}:`,
    ...list.map((l) => `- ${l}`),
    ...(total ? [``, `Total: ${total}`] : []),
    ``,
    `Your cart: ${cart.cart_url}`,
    ``,
    `Any questions about sizes, delivery or returns? Just reply to this email, or ask ${botName} on the website.`,
    ``,
    `${shopName}`,
    ``,
    why,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f3f1ec;padding:24px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1d1d1f">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8e6e1;border-radius:16px;padding:28px">
<p style="margin:0 0 6px;font-size:13px;color:#6e6e73">${esc(shopName)}</p>
<h1 style="margin:0 0 16px;font-size:21px;line-height:1.3">Still thinking it over? Your cart is saved.</h1>
<ul style="margin:0 0 16px;padding-left:18px;font-size:15px;line-height:1.6">${list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
${total ? `<p style="margin:0 0 18px;font-size:15px">Total: <strong>${esc(total)}</strong></p>` : ""}
<p style="margin:0 0 20px"><a href="${esc(cart.cart_url)}" style="display:inline-block;background:#1d1d1f;color:#fff;text-decoration:none;padding:11px 18px;border-radius:999px;font-size:15px">Back to my cart</a></p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5">Any questions about sizes, delivery or returns? Just reply to this email, or ask ${esc(botName)} on the website.</p>
<p style="margin:0;font-size:12px;color:#6e6e73;line-height:1.5">${esc(why)}</p>
</div></body></html>`;
  return { subject, text, html };
}
