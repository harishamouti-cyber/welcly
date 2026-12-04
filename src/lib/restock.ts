/**
 * Back-in-stock emails: a shopper told an item is sold out can leave their email, and gets one
 * email when the store's own product data shows it in stock again. Only the shop's own catalog
 * products can be watched; entries expire after 60 days.
 */
import type { CatalogItem, RestockWatch } from "./types";
import type { Variant } from "./stock";

export const RESTOCK_MAX = 300;
export const RESTOCK_TTL_MS = 60 * 24 * 60 * 60 * 1000;

const bare = (url: string) => url.split(/[?#]/)[0].replace(/\/$/, "").toLowerCase();

/** The catalog product a watch request names, or null when it is not one of the shop's products. */
export function watchedProduct(url: string, catalog: CatalogItem[]) {
  const want = bare(url);
  return catalog.find((c) => c.kind === "product" && bare(c.url) === want) || null;
}

/** Adds a watch, dropping expired ones and keeping the newest RESTOCK_MAX. */
export function addWatch(list: RestockWatch[] | undefined, watch: RestockWatch, now = Date.now()) {
  return [...fresh(list, now), watch].slice(-RESTOCK_MAX);
}

export function fresh(list: RestockWatch[] | undefined, now = Date.now()) {
  return (list || []).filter((w) => now - Date.parse(w.at) < RESTOCK_TTL_MS);
}

/** In stock again? From live variants when we have them, else from the catalog's last check. */
export function backInStock(watch: RestockWatch, variants: Variant[] | null, item: CatalogItem | null) {
  const parts = (watch.option || "").split(/\s*\/\s*/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (variants?.length) {
    return variants.some(
      (v) => v.available && parts.every((p) => v.title.split(/\s*\/\s*/).map((x) => x.toLowerCase()).includes(p)),
    );
  }
  if (!item || item.available !== true) return false;
  if (!parts.length) return true;
  const soldOut = (item.sold_out_options || "").toLowerCase().split(/\s*,\s*/);
  return !parts.some((p) => soldOut.includes(p));
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function restockEmail(input: { shopName: string; botName: string; watch: RestockWatch }) {
  const { shopName, botName, watch } = input;
  const what = watch.option ? `${watch.title} (${watch.option})` : watch.title;
  const subject = `Back in stock at ${shopName}: ${watch.title}`;
  const why = `You’re getting this one email because you asked ${botName} on ${shopName}’s website to tell you when this was back. We won’t email you again about it.`;
  const text = [
    `Hi,`,
    ``,
    `Good news: ${what} is back in stock at ${shopName}.`,
    ``,
    `See it here: ${watch.url}`,
    ``,
    `Stock can sell out again quickly. Questions? Just reply to this email.`,
    ``,
    shopName,
    ``,
    why,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f3f1ec;padding:24px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1d1d1f">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8e6e1;border-radius:16px;padding:28px">
<p style="margin:0 0 6px;font-size:13px;color:#6e6e73">${esc(shopName)}</p>
<h1 style="margin:0 0 16px;font-size:21px;line-height:1.3">${esc(what)} is back in stock.</h1>
<p style="margin:0 0 20px"><a href="${esc(watch.url)}" style="display:inline-block;background:#1d1d1f;color:#fff;text-decoration:none;padding:11px 18px;border-radius:999px;font-size:15px">See it in the shop</a></p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5">Stock can sell out again quickly. Questions? Just reply to this email.</p>
<p style="margin:0;font-size:12px;color:#6e6e73;line-height:1.5">${esc(why)}</p>
</div></body></html>`;
  return { subject, text, html };
}

/** Live variants for a Shopify product page, or null when the store does not publish them. */
export async function liveVariants(
  url: string,
  fetcher: (u: URL) => Promise<{ ok: boolean; json(): Promise<unknown> }>,
): Promise<Variant[] | null> {
  if (!/\/products\/[^/?#]+/.test(url)) return null;
  try {
    const res = await fetcher(new URL(url.split(/[?#]/)[0].replace(/\/$/, "") + ".js"));
    if (!res.ok) return null;
    const data = (await res.json()) as { variants?: Array<{ title?: unknown; available?: unknown }> };
    const list = (data.variants || [])
      .filter((v) => typeof v.title === "string" && typeof v.available === "boolean")
      .map((v) => ({ title: v.title as string, available: v.available as boolean }))
      .slice(0, 100);
    return list.length ? list : null;
  } catch {
    return null;
  }
}
