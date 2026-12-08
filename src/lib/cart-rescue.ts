/**
 * Free-Shipping Threshold Upsell ("Cart Rescue"):
 * 1. Extracts the store's real free-shipping threshold from its crawled shipping/policy pages.
 * 2. Compares against the shopper's live cart total (Shopify /cart.js or WooCommerce Store API).
 * 3. When the shopper is $10–$25 (configurable) below free shipping, suggests up to 2 real
 *    in-stock catalog items that bridge the exact gap — pure deterministic math, zero hallucination.
 */
import { priceOf } from "./selling";
import type { CatalogItem, Citation, SourcePage } from "./types";

export const CART_RESCUE_MIN_GAP = 10;
export const CART_RESCUE_MAX_GAP = 25;

export type FreeShippingThreshold = {
  amount: number;
  currency: string | null;
  symbol: string;
  sentence: string;
  sourceUrl: string;
  sourceTitle: string;
};

export type LiveCartInput = {
  /** Cart subtotal/total in minor units (cents/pence), matching Shopify /cart.js and Woo Store API. */
  total: number;
  currency?: string | null;
  items?: string[];
};

export type CartRescueUpsell = {
  gap: number;
  threshold: number;
  cartTotal: number;
  underCap: number;
  currency: string | null;
  symbol: string;
  message: string;
  items: CatalogItem[];
  source: Citation;
};

const SYMBOL_TO_CURRENCY: Record<string, string> = {
  "£": "GBP",
  "€": "EUR",
  "¥": "JPY",
  "₹": "INR",
};

const CURRENCY_TO_SYMBOL: Record<string, string> = {
  USD: "$",
  CAD: "$",
  AUD: "$",
  NZD: "$",
  GBP: "£",
  EUR: "€",
  JPY: "¥",
  INR: "₹",
};

const ISO_CODES = /\b(USD|GBP|EUR|CAD|AUD|NZD|CHF|SEK|NOK|DKK|AED|PKR|INR)\b/;

/** Per-page memoization cache so repeated Cart Rescue checks are O(1). */
const thresholdCache = new Map<string, { text: string; value: Omit<FreeShippingThreshold, "sourceUrl" | "sourceTitle"> | null }>();

const FREE_SHIP_PATTERNS: RegExp[] = [
  // "Free shipping on orders over $75", "Free UK delivery on orders of £50 or more", "Complimentary shipping over €100+"
  /\b(?:free|complimentary)\s+(?:[a-z]+\s+){0,3}(?:shipping|delivery|postage)\b[^.!?\n]{0,60}?\b(?:orders?\s+)?(?:of\s+|over\s+|above\s+|starting\s+at\s+|from\s+|when\s+you\s+spend\s+|spend\s+)(?:([£€$¥₹])\s*|\b(USD|GBP|EUR|CAD|AUD|NZD)\s*)(\d{2,5}(?:,\d{3})*(?:\.\d{1,2})?)\b/i,
  // "Orders over $75 get free shipping", "Orders $60+ ship free", "Spend $50 or more for free delivery"
  /\b(?:orders?\s+(?:of\s+|over\s+|above\s+)?|spend\s+)(?:([£€$¥₹])\s*|\b(USD|GBP|EUR|CAD|AUD|NZD)\s*)(\d{2,5}(?:,\d{3})*(?:\.\d{1,2})?)\+?\s*(?:or\s+more|and\s+(?:over|above|up))?\s*(?:to\s+(?:get|unlock|qualify\s+for)|get|receive|qualify\s+for|enjoy|for|ship(?:s)?\s+for)?\s*(?:free|complimentary)\s+(?:[a-z]+\s+){0,2}(?:shipping|delivery|postage)\b/i,
  // "Orders $60 and over ship free" / "Orders over $75 ship free"
  /\borders?\s+(?:of\s+|over\s+|above\s+)?(?:([£€$¥₹])\s*|\b(USD|GBP|EUR|CAD|AUD|NZD)\s*)(\d{2,5}(?:,\d{3})*(?:\.\d{1,2})?)\+?\s*(?:or\s+more|and\s+(?:over|above|up))?\s+ship\s+free\b/i,
];

const IGNORE_SENTENCE = /\b(?:free\s+returns?|return\s+shipping|exchange\s+shipping|express\s+shipping\s+is|next[- ]day\s+delivery\s+is)\b/i;

function parsePageThreshold(text: string): Omit<FreeShippingThreshold, "sourceUrl" | "sourceTitle"> | null {
  if (!/(?:free|complimentary)\s+(?:[a-z]+\s+){0,3}(?:shipping|delivery|postage)|ship\s+free/i.test(text)) {
    return null;
  }
  const candidates: Array<Omit<FreeShippingThreshold, "sourceUrl" | "sourceTitle"> & { score: number }> = [];
  for (const rawSentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    const sentence = rawSentence.trim();
    if (sentence.length < 12 || sentence.length > 320) continue;
    if (IGNORE_SENTENCE.test(sentence)) continue;
    for (const pattern of FREE_SHIP_PATTERNS) {
      const m = sentence.match(pattern);
      if (!m) continue;
      const sym = m[1] || "";
      const code = m[2]?.toUpperCase() || sentence.match(ISO_CODES)?.[1] || SYMBOL_TO_CURRENCY[sym] || null;
      const amount = Number((m[3] || "").replace(/,/g, ""));
      if (!Number.isFinite(amount) || amount < 10 || amount > 10_000) continue;
      const symbol = sym || (code ? CURRENCY_TO_SYMBOL[code] || `${code} ` : "$");
      // Prefer standard/domestic over express/international if a page lists multiple tiers.
      let score = 10;
      if (/\b(?:standard|domestic|regular)\b/i.test(sentence)) score += 3;
      if (/\b(?:express|overnight|international|worldwide|priority)\b/i.test(sentence)) score -= 4;
      candidates.push({ amount, currency: code, symbol, sentence, score });
      break;
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.score - a.score || a.amount - b.amount);
  const best = candidates[0];
  return { amount: best.amount, currency: best.currency, symbol: best.symbol, sentence: best.sentence };
}

function pagePriority(page: SourcePage): number {
  const hay = `${page.url} ${page.title}`.toLowerCase();
  if (/shipping|delivery|postage/.test(hay)) return 3;
  if (/faq|help|policy|policies/.test(hay)) return 2;
  try {
    if (new URL(page.url).pathname === "/") return 1;
  } catch {
    /* ignore */
  }
  return 0;
}

/** Extracts the shop's real free-shipping threshold from its crawled pages, or null if none exists. */
export function extractFreeShippingThreshold(pages: SourcePage[]): FreeShippingThreshold | null {
  let best: (FreeShippingThreshold & { priority: number }) | null = null;
  for (const page of pages) {
    let hit = thresholdCache.get(page.url);
    if (!hit || hit.text !== page.text) {
      const value = parsePageThreshold(page.text);
      hit = { text: page.text, value };
      thresholdCache.delete(page.url);
      thresholdCache.set(page.url, hit);
      if (thresholdCache.size > 5000) thresholdCache.delete(thresholdCache.keys().next().value as string);
    }
    if (!hit.value) continue;
    const priority = pagePriority(page);
    if (!best || priority > best.priority) {
      best = {
        ...hit.value,
        sourceUrl: page.url,
        sourceTitle: page.title || "Shipping policy",
        priority,
      };
    }
  }
  if (!best) return null;
  return {
    amount: best.amount,
    currency: best.currency,
    symbol: best.symbol,
    sentence: best.sentence,
    sourceUrl: best.sourceUrl,
    sourceTitle: best.sourceTitle,
  };
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function formatMoney(amount: number, symbol: string): string {
  const rounded = Math.round(amount * 100) / 100;
  const num = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `${symbol}${num}`;
}

function isInCart(item: CatalogItem, cartTitles: Set<string>): boolean {
  if (!cartTitles.size) return false;
  const t = normalizeTitle(item.title);
  if (!t) return false;
  for (const c of cartTitles) {
    if (c === t || c.startsWith(`${t} `) || t.startsWith(`${c} `)) return true;
  }
  return false;
}

/**
 * Computes a deterministic free-shipping upsell with up to 2 real in-stock catalog items
 * that bridge the exact gap. Returns null when no threshold exists, the cart already qualifies,
 * currencies conflict, the gap is outside [minGap, maxGap], or no suitable in-stock add-ons exist.
 */
export function buildCartRescueUpsell(input: {
  pages: SourcePage[];
  catalog: CatalogItem[];
  cart: LiveCartInput;
  minGap?: number;
  maxGap?: number;
  maxItems?: number;
}): CartRescueUpsell | null {
  const { pages, catalog, cart } = input;
  const minGap = input.minGap ?? CART_RESCUE_MIN_GAP;
  const maxGap = input.maxGap ?? CART_RESCUE_MAX_GAP;
  const maxItems = input.maxItems ?? 2;

  if (!Number.isFinite(cart.total) || cart.total <= 0) return null;
  const threshold = extractFreeShippingThreshold(pages);
  if (!threshold) return null;

  const cartCurrency = cart.currency ? cart.currency.toUpperCase() : null;
  if (threshold.currency && cartCurrency && threshold.currency !== cartCurrency) return null;

  const cartTotal = Math.round(cart.total) / 100;
  const gap = Math.round((threshold.amount - cartTotal) * 100) / 100;
  if (gap <= 0 || gap < minGap || gap > maxGap) return null;

  const symbol = (cartCurrency && CURRENCY_TO_SYMBOL[cartCurrency]) || threshold.symbol || "$";
  const cartTitles = new Set((cart.items || []).map(normalizeTitle).filter(Boolean));

  // Keep add-on suggestions reasonable (never suggest a $300 jacket to bridge a $14 gap).
  const maxAddonPrice = Math.max(gap + 15, Math.ceil((gap * 1.8) / 5) * 5);

  const candidates = catalog
    .filter((c) => {
      if (c.kind !== "product" || c.available === false) return false;
      const p = priceOf(c);
      if (p < gap || p > maxAddonPrice) return false;
      if (isInCart(c, cartTitles)) return false;
      return true;
    })
    .sort((a, b) => {
      const diffA = priceOf(a) - gap;
      const diffB = priceOf(b) - gap;
      if (Math.abs(diffA - diffB) > 0.01) return diffA - diffB;
      // Tie-break: prefer items with Shopify variant_id (1-click Add to cart) and image.
      const scoreA = (a.variant_id ? 2 : 0) + (a.image ? 1 : 0);
      const scoreB = (b.variant_id ? 2 : 0) + (b.image ? 1 : 0);
      return scoreB - scoreA;
    });

  const items = candidates.slice(0, maxItems);
  if (!items.length) return null;

  const highestPrice = Math.max(...items.map(priceOf));
  const underCap = Math.max(5, Math.ceil((highestPrice + 0.01) / 5) * 5);
  const gapLabel = formatMoney(gap, symbol);
  const capLabel = formatMoney(underCap, symbol);
  const countPhrase =
    items.length === 1
      ? `here is 1 in-stock add-on under ${capLabel}`
      : `here are ${items.length} in-stock add-ons under ${capLabel}`;

  return {
    gap,
    threshold: threshold.amount,
    cartTotal,
    underCap,
    currency: cartCurrency || threshold.currency,
    symbol,
    message: `You're ${gapLabel} away from free shipping — ${countPhrase}.`,
    items,
    source: {
      title: threshold.sourceTitle,
      url: threshold.sourceUrl,
      quote: threshold.sentence,
    },
  };
}

const FREE_SHIPPING_ASK = /\b(?:free\s+(?:shipping|delivery|postage)|qualify\s+for\s+free\s+(?:shipping|delivery)|how\s+much\s+more\s+(?:for|to\s+get)\s+free\s+(?:shipping|delivery)|add\s+(?:to\s+(?:my\s+)?cart\s+)?(?:for|to\s+get)\s+free\s+(?:shipping|delivery))\b/i;

/**
 * Deterministic chat answer when a shopper with a live cart asks about free shipping
 * or what to add to reach free shipping. Zero LLM call, zero hallucination.
 */
export function cartRescueChatAnswer(
  question: string,
  pages: SourcePage[],
  catalog: CatalogItem[],
  cart?: LiveCartInput | null,
): { content: string; items: CatalogItem[]; source: Citation } | null {
  if (!cart || !Number.isFinite(cart.total) || cart.total <= 0) return null;
  if (!FREE_SHIPPING_ASK.test(question)) return null;

  const threshold = extractFreeShippingThreshold(pages);
  if (!threshold) return null;

  const cartCurrency = cart.currency ? cart.currency.toUpperCase() : null;
  if (threshold.currency && cartCurrency && threshold.currency !== cartCurrency) return null;

  const symbol = (cartCurrency && CURRENCY_TO_SYMBOL[cartCurrency]) || threshold.symbol || "$";
  const cartTotal = Math.round(cart.total) / 100;
  const gap = Math.round((threshold.amount - cartTotal) * 100) / 100;
  const source: Citation = {
    title: threshold.sourceTitle,
    url: threshold.sourceUrl,
    quote: threshold.sentence,
  };

  if (gap <= 0) {
    return {
      content: `Good news — your cart (${formatMoney(cartTotal, symbol)}) already qualifies for free shipping on orders over ${formatMoney(threshold.amount, symbol)}.`,
      items: [],
      source,
    };
  }

  const upsell = buildCartRescueUpsell({
    pages,
    catalog,
    cart,
    minGap: 0.01,
    maxGap: Math.max(threshold.amount, 250),
    maxItems: 2,
  });

  if (upsell) {
    return {
      content: upsell.message,
      items: upsell.items,
      source: upsell.source,
    };
  }

  return {
    content: `You're ${formatMoney(gap, symbol)} away from free shipping (orders over ${formatMoney(threshold.amount, symbol)}).`,
    items: [],
    source,
  };
}
