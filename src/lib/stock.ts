/**
 * "Is the blue one in M available?": answered from the store's live product data, not the model.
 * Shopify publishes every product's options and stock at /products/<handle>.js; we read it at
 * question time, so the answer is current. Anything unclear goes back to the normal answer path.
 */
import type { Answer, CatalogItem } from "./types";

export type Variant = { title: string; available: boolean };

const STOCK_Q = /\b(in stock|available|availability|sold out|any left|have (it|this|one|them|the)\b.*\bin\b|do you have .* in|come in|left in)\b/i;

/** Option values named in the question: words like "Blue" anywhere, sizes like "M" only in capitals or after "size". */
export function requestedOptions(question: string, variants: Variant[]) {
  const values = new Set(variants.flatMap((v) => v.title.split(/\s*\/\s*/)).filter((v) => v && v !== "Default Title"));
  const asked: string[] = [];
  for (const value of values) {
    const esc = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const short = value.length <= 3;
    const re = short ? new RegExp(`(?<![\\w'’])${esc}(?![\\w'’])|\\bsize\\s+${esc}\\b`, short && /[a-z]/i.test(value) ? "" : "i") : new RegExp(`\\b${esc}\\b`, "i");
    if (re.test(question) || (short && new RegExp(`\\bsize\\s+${esc}\\b`, "i").test(question))) asked.push(value);
  }
  return asked;
}

/** The product the question is about: named in it (most title words), else the page the shopper is on. */
export function productFor(question: string, catalog: CatalogItem[], onPage?: CatalogItem) {
  const q = question.toLowerCase();
  let best: { item: CatalogItem; score: number } | null = null;
  for (const item of catalog) {
    if (item.kind !== "product") continue;
    const words = item.title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const score = words.filter((w) => q.includes(w)).length;
    if (score >= Math.min(2, words.length) && score > (best?.score || 0)) best = { item, score };
  }
  return best?.item || onPage;
}

export function stockReply(product: CatalogItem, asked: string[], variants: Variant[]): Answer | null {
  if (!asked.length) return null;
  const has = (v: Variant) => {
    const parts = v.title.split(/\s*\/\s*/).map((p) => p.toLowerCase());
    return asked.every((a) => parts.includes(a.toLowerCase()));
  };
  const match = variants.filter(has);
  if (!match.length) return null;
  const lower = asked.map((a) => a.toLowerCase());
  const want = match[0].title.split(/\s*\/\s*/).filter((p) => lower.includes(p.toLowerCase())).join(" / ");
  const inStock = match.filter((v) => v.available);
  const out = match.filter((v) => !v.available);
  let content: string;
  if (!out.length) content = `Yes, ${product.title} in ${want} is in stock right now.`;
  else if (!inStock.length) {
    const others = variants.filter((v) => v.available).slice(0, 5).map((v) => v.title);
    content = `Sorry, ${product.title} in ${want} is sold out right now.${others.length ? ` Still in stock: ${others.join(", ")}.` : ""}`;
  } else content = `${product.title} in ${want}: in stock in ${inStock.map((v) => v.title).join(", ")}; sold out in ${out.map((v) => v.title).join(", ")}.`;
  return {
    content,
    sources: [{ title: product.title, url: product.url, quote: match.map((v) => `${v.title}: ${v.available ? "in stock" : "sold out"}`).join("; ") }],
    unknown: false,
    confidence: 0.95,
    ...(inStock.length ? {} : { restock: { url: product.url, title: product.title, option: want } }),
  };
}

type Fetcher = (url: URL) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Live stock answer for a Shopify product, or null to use the normal answer path. */
export async function liveStockAnswer(question: string, catalog: CatalogItem[], onPage: CatalogItem | undefined, fetcher: Fetcher): Promise<Answer | null> {
  if (!STOCK_Q.test(question)) return null;
  const product = productFor(question, catalog, onPage);
  if (!product?.variant_id || !/\/products\/[^/?#]+/.test(product.url)) return null;
  try {
    const url = new URL(product.url.split(/[?#]/)[0].replace(/\/$/, "") + ".js");
    const res = await fetcher(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { variants?: Array<{ title?: string; available?: boolean }> };
    const variants = (data.variants || [])
      .filter((v) => typeof v.title === "string" && typeof v.available === "boolean")
      .map((v) => ({ title: v.title as string, available: v.available as boolean }))
      .slice(0, 100);
    return stockReply(product, requestedOptions(question, variants), variants);
  } catch {
    return null;
  }
}
