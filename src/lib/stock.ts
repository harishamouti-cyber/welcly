/**
 * "Is the blue one in M available?": answered from the store's live product data, not the model.
 * Uses fetchLiveProduct() (90-second cache + in-flight dedupe, Shopify /products/<handle>.js AND
 * Schema.org Product JSON-LD fallback) so stock and price answers are fresh and sub-millisecond
 * on repeat queries. Anything unclear goes back to the normal answer path.
 */
import { applyLiveSnapshot, fetchLiveProduct, type LiveFetcher } from "./live-product";
import type { Answer, CatalogItem } from "./types";

export type Variant = { title: string; available: boolean; price?: string | null };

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
  const livePrice = inStock[0]?.price || match[0]?.price || product.price;
  let content: string;
  if (!out.length) {
    content = `Yes, ${product.title} in ${want} is in stock right now${livePrice ? ` (${livePrice})` : ""}.`;
  } else if (!inStock.length) {
    const others = variants.filter((v) => v.available).slice(0, 5).map((v) => v.title);
    content = `Sorry, ${product.title} in ${want} is sold out right now.${others.length ? ` Still in stock: ${others.join(", ")}.` : ""}`;
  } else {
    content = `${product.title} in ${want}: in stock in ${inStock.map((v) => v.title).join(", ")}; sold out in ${out.map((v) => v.title).join(", ")}.`;
  }
  return {
    content,
    sources: [{ title: product.title, url: product.url, quote: match.map((v) => `${v.title}: ${v.available ? "in stock" : "sold out"}`).join("; ") }],
    unknown: false,
    cards: [product],
    confidence: 0.95,
    ...(inStock.length ? {} : { restock: { url: product.url, title: product.title, option: want } }),
  };
}

/** Live stock & price answer (Shopify .js or JSON-LD, cached 90s), or null to use the normal answer path. */
export async function liveStockAnswer(
  question: string,
  catalog: CatalogItem[],
  onPage: CatalogItem | undefined,
  fetcher: LiveFetcher,
): Promise<Answer | null> {
  if (!STOCK_Q.test(question)) return null;
  const product = productFor(question, catalog, onPage);
  if (!product || !/^https?:\/\//i.test(product.url)) return null;
  const snap = await fetchLiveProduct(product, fetcher);
  if (snap.source === "stored") return null;
  const freshProduct = applyLiveSnapshot(product, snap);

  if (snap.variants.length) {
    const asked = requestedOptions(question, snap.variants);
    if (asked.length) return stockReply(freshProduct, asked, snap.variants);
    // If the shopper named a colour or size we didn't recognise in this product's variants,
    // fall back to the normal answer path rather than claiming the product is in stock.
    if (
      /\b(?:size\s+[a-z0-9.]+|in\s+(?:black|white|red|blue|navy|green|grey|gray|pink|purple|yellow|orange|brown|beige|cream|tan|olive|sage|ivory|gold|silver|xxs|xs|s|m|l|xl|xxl|small|medium|large))\b/i.test(
        question,
      )
    ) {
      return null;
    }
  }
  // Product-level live stock answer when no specific option was named.
  if (typeof snap.available === "boolean") {
    const priceBit = freshProduct.price ? ` at ${freshProduct.price}` : "";
    const content = snap.available
      ? `Yes, ${freshProduct.title} is in stock right now${priceBit}.`
      : `Sorry, ${freshProduct.title} is sold out right now.`;
    return {
      content,
      sources: [
        {
          title: freshProduct.title,
          url: freshProduct.url,
          quote: `${freshProduct.title}: ${snap.available ? "in stock" : "sold out"}${freshProduct.price ? `, ${freshProduct.price}` : ""}`,
        },
      ],
      unknown: false,
      cards: [freshProduct],
      confidence: 0.95,
      ...(snap.available ? {} : { restock: { url: freshProduct.url, title: freshProduct.title } }),
    };
  }
  return null;
}
