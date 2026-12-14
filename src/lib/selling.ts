/**
 * Selling helpers that only use the shop's own catalog: a step-by-step gift finder and
 * "You might also like" items under a single-product answer. Nothing here invents a product,
 * price or claim; every card is a real catalog item.
 */
import type { CatalogItem } from "./types";

const STOP = new Set(
  "the and for with from this that your our new set pack size mini large small one two by of in on to a an".split(" "),
);
const readWords = (s: string) =>
  s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
/** Words of a title or description, remembered: every answer compares one product with all. */
const WORDS = new Map<string, string[]>();
const words = (s: string) => {
  let hit = WORDS.get(s);
  if (!hit) {
    hit = readWords(s);
    WORDS.set(s, hit);
    if (WORDS.size > 50000) WORDS.delete(WORDS.keys().next().value as string);
  }
  return hit;
};

export const priceOf = (c: CatalogItem) => Number(String(c.price_raw ?? c.price ?? "").replace(/[^0-9.]/g, "")) || 0;

/** Up to two other in-stock products most like this one (shared title words, then close price). */
export function relatedItems(item: CatalogItem, catalog: CatalogItem[], max = 2) {
  const mine = new Set(words(item.title));
  const myDesc = new Set(words(item.description || "").slice(0, 60));
  if (!mine.size) return [];
  const base = priceOf(item);
  return catalog
    .filter((c) => c.kind === "product" && c.id !== item.id && c.url !== item.url && c.available !== false)
    .map((c) => {
      const t = words(c.title);
      const title = t.filter((w) => mine.has(w)).length;
      const desc = t.filter((w) => myDesc.has(w)).length;
      const price = base && priceOf(c) ? Math.abs(priceOf(c) - base) / base : 1;
      return { c, score: title * 2 + desc - Math.min(price, 1) * 0.5, title, desc };
    })
    .filter((x) => x.title + x.desc > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.c);
}

const RECIPIENTS: Array<{ chip: string; ask: RegExp; match: RegExp }> = [
  { chip: "For her", ask: /\b(her|she|women|woman|wife|girlfriend|mum|mom|mother|sister|daughter|ladies)\b/i, match: /\b(women|woman|womens|ladies|her|girls?)\b/i },
  { chip: "For him", ask: /\b(him|he|men|man|husband|boyfriend|dad|father|brother|son)\b/i, match: /\b(men|mens|man|him|boys?)\b/i },
  { chip: "For kids", ask: /\b(kids?|child|children|baby|toddler|teen)\b/i, match: /\b(kids?|child|children|baby|toddler|junior)\b/i },
  { chip: "For the home", ask: /\b(home|house|kitchen|housewarming)\b/i, match: /\b(home|kitchen|candle|mug|decor|cushion|vase|plant)\b/i },
];

const GIFT = /\b(gifts?|presents?|stocking fillers?|secret santa)\b/i;
const NOT_FINDER = /\bgift ?(cards?|wrap(ping)?|receipts?|notes?|vouchers?|boxes|sets? of)\b|\bwrap\b|\bas a (gift|present)\b/i;

/**
 * Gift finder in three short steps, each step carried by the chip text itself:
 * "gift ideas" → who is it for → budget → three products.
 */
export function giftFinder(question: string, catalog: CatalogItem[]) {
  if (!GIFT.test(question) || NOT_FINDER.test(question)) return null;
  const products = catalog.filter((c) => c.kind === "product" && c.available !== false);
  if (products.length < 3) return null;
  const text = (c: CatalogItem) => `${c.title} ${c.description || ""}`;
  const range = question.match(/\bbetween\s*[^\d\s]?\s*(\d+(?:\.\d+)?)\s*(?:and|to|-)\s*[^\d\s]?\s*(\d+(?:\.\d+)?)/i) ||
    question.match(/[^\d\s]?\s*(\d+(?:\.\d+)?)\s*(?:-|to)\s*[^\d\s]?\s*(\d+(?:\.\d+)?)\b/);
  const budget = range ? Number(range[2]) : Number(question.match(/\b(?:under|below|less than|max|up to)\s*[^\d\s]?\s*(\d+(?:\.\d+)?)/i)?.[1] || 0);
  const floor = range ? Number(range[1]) : 0;
  // A budget is enough to show gifts: who it's for can come after.
  const who =
    RECIPIENTS.find((r) => r.ask.test(question)) || (/\banyone\b/i.test(question) || budget ? "anyone" : null);
  const forWho = who && who !== "anyone" ? products.filter((c) => who.match.test(text(c))) : [];
  const pool = forWho.length >= 2 ? forWho : products;
  const label = who && who !== "anyone" ? who.chip.toLowerCase() : "anyone";

  if (!who) {
    const chips = RECIPIENTS.filter((r) => products.some((c) => r.match.test(text(c)))).map((r) => `Gift ${r.chip.toLowerCase()}`);
    return {
      content: "Happy to help you find a gift. Who is it for?",
      items: [] as CatalogItem[],
      chips: [...chips.slice(0, 3), "Gift for anyone"],
    };
  }
  const priced = pool.filter((c) => priceOf(c) > 0).sort((a, b) => priceOf(a) - priceOf(b));
  if (!budget && priced.length >= 3) {
    const symbol = priced[0].price?.match(/^[^\d\s]+/)?.[0] || "";
    const at = (f: number) => Math.max(5, Math.ceil(priceOf(priced[Math.min(priced.length - 1, Math.floor(priced.length * f))]) / 5) * 5);
    const tiers = [...new Set([at(0.34), at(0.67), at(1)])];
    return {
      content: "Nice. What would you like to spend?",
      items: [] as CatalogItem[],
      chips: tiers.map((t) => `Gift ${label} under ${symbol}${t}`),
    };
  }
  const fit = budget ? priced.filter((c) => priceOf(c) <= budget && priceOf(c) >= floor) : pool;
  const picks = (fit.length ? fit : priced).slice(-3).reverse();
  if (!picks.length) return null;
  const list = picks.map((c) => (c.price ? `${c.title} (${c.price})` : c.title)).join(", ");
  return {
    content: fit.length
      ? `Here are a few gift ideas from the shop: ${list}. Want to see more, or something cheaper?`
      : `Nothing is under that budget right now. The closest are ${list}.`,
    items: picks,
    chips: ["Show more", "Cheaper options"],
  };
}
