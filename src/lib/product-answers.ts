/**
 * Product questions answered exactly from the product list and the shop's own words, before any
 * model call: best sellers (only the ones the shop names), sizes and colours (from each
 * product's options), and "something for running in the rain" (products whose own text fits
 * the need). Nothing here claims what the shop doesn't say: no "popular" without the shop
 * saying so, no stock without live stock data.
 */
import { findMentionedCatalogItems, matchCatalogItems } from "./catalog";
import type { CatalogItem, SourcePage } from "./types";

type Reply = { content: string; items: CatalogItem[]; chips: string[] };

const products = (catalog: CatalogItem[]) => catalog.filter((c) => c.kind === "product" && c.available !== false);
const listOf = (items: CatalogItem[]) => items.map((c) => (c.price ? `${c.title} (${c.price})` : c.title));
/** "A, B and C" */
export function andList(parts: string[]) {
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

// ── Best sellers ─────────────────────────────────────────────────────────────────────────────

const ASKS_BEST =
  /\b(best[- ]?sell(?:er|ers|ing)|most popular|popular|top[- ]?sell(?:er|ers|ing)|top products|(?:customer|fan) favou?rites?|favou?rites|what sells (?:best|most)|what(?:'|’)?s hot|trending)\b/i;
const SAYS_BEST =
  /\b(best[- ]?sell(?:er|ers|ing)|most popular|top[- ]sell(?:er|ers|ing)|(?:customer|fan) favou?rites?)\b/i;

/**
 * "What are your best sellers?": the products the shop itself calls best sellers (in the
 * product's text, or a page sentence naming it). When the shop names none, it says so and
 * offers a few to start with, never calling them popular.
 */
export function bestSellerAnswer(question: string, catalog: CatalogItem[], pages: SourcePage[]): Reply | null {
  if (!ASKS_BEST.test(question)) return null;
  const all = products(catalog);
  if (all.length < 2) return null;
  const named = new Set<CatalogItem>();
  for (const c of all) if (SAYS_BEST.test(`${c.title} ${c.description || ""}`)) named.add(c);
  for (const p of pages) {
    if (!SAYS_BEST.test(p.text)) continue;
    for (const s of p.text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/)) {
      if (!SAYS_BEST.test(s)) continue;
      const low = s.toLowerCase();
      for (const c of all) if (low.includes(c.title.toLowerCase())) named.add(c);
    }
  }
  const picks = [...named].slice(0, 4);
  if (picks.length)
    return {
      content: `Our best sellers are ${andList(listOf(picks))}.`,
      items: picks,
      chips: ["Show more", "Cheaper options"],
    };
  const starters = [...all].sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image))).slice(0, 3);
  return {
    content: `The shop doesn't say which items sell best, but here are a few to start with: ${andList(listOf(starters))}. Do you have a budget in mind?`,
    items: starters,
    chips: ["Show more", "Cheaper options"],
  };
}

// ── Sizes and colours ────────────────────────────────────────────────────────────────────────

const COLOUR =
  /^(black|white|red|blue|navy|green|grey|gray|pink|purple|yellow|orange|brown|beige|cream|tan|olive|sage|ivory|gold|silver|burgundy|khaki|teal|oat|rust|charcoal|natural|stone|sand|camel|mustard|lilac|coral|mint)$/i;
const ASKS_SIZES = /\b(what|which) sizes?\b|\bsizes? (?:does|do|is|are|come|available|range)\b|\bsize range\b|\bcome in (?:what|which) sizes?\b/i;
const ASKS_COLOURS = /\b(what|which) colou?rs?\b|\bcolou?rs? (?:does|do|is|are|come|available)\b|\bcolou?r options\b/i;
const ASKS_ONE = /\b(come in|comes in|available in|have (?:it|this|that|them|the [\w\s-]+?) in|in (?:a |an )?(?:size )?)\b/i;

/** "Black, Blue / US 7, US 8" → [["Black","Blue"],["US 7","US 8"]] */
function optionGroups(variant: string) {
  return variant
    .split(/\s*\/\s*|\s*;\s*|\n/)
    .map((g) => g.split(/\s*,\s*/).map((v) => v.trim()).filter(Boolean))
    .filter((g) => g.length);
}

/** The one product a question is about, by name, or the page the shopper is on. */
function productAsked(question: string, catalog: CatalogItem[], current?: CatalogItem | null) {
  const list = products(catalog);
  const named = findMentionedCatalogItems(question, list, 1)[0];
  if (named) return named;
  // Match by name without the colour or size asked about ("rain jacket … in green"), which the
  // product may not come in: that's the answer, not a reason to find nothing.
  const bare = question.replace(/\b(?:in\s+)?(?:black|white|red|blue|navy|green|grey|gray|pink|purple|yellow|orange|brown|beige|cream|tan|olive|sage|ivory|gold|silver|burgundy|khaki|teal|oat|rust|xx?s|xx?l|s|m|l|small|medium|large)\b/gi, " ");
  const hit = matchCatalogItems(bare, list, 1)[0];
  if (hit) return hit;
  return /\b(it|this|that|these|them)\b/i.test(question) ? current || null : null;
}

/**
 * "What sizes does the trail shoe come in?", "Does it come in blue?", "Do you have the tee in
 * XL?": answered from that product's own options. Says which options exist, never whether
 * they're in stock (live stock is checked elsewhere).
 */
export function optionsAnswer(question: string, catalog: CatalogItem[], current?: CatalogItem | null): Reply | null {
  const item = productAsked(question, catalog, current);
  if (!item?.variant) return null;
  const groups = optionGroups(item.variant);
  if (!groups.length) return null;
  const colours = groups.find((g) => g.every((v) => COLOUR.test(v))) || [];
  const others = groups.filter((g) => g !== colours).flat();
  const q = ` ${question.toLowerCase().replace(/[?!.,]/g, " ")} `;
  const named = groups.flat().filter((v) => q.includes(` ${v.toLowerCase()} `));
  const askedColour = q.match(/\b(black|white|red|blue|navy|green|grey|gray|pink|purple|yellow|orange|brown|beige|cream|tan|olive|sage|ivory|gold|silver|burgundy|khaki|teal|oat|rust)\b/)?.[1];
  const sizes = others.length ? `sizes ${andList(others)}` : "";
  const colourText = colours.length ? andList(colours) : "";
  const base = { items: [item], chips: ["Similar", "Cheaper options"] };

  if (named.length && ASKS_ONE.test(question))
    return { ...base, content: `Yes, the ${item.title} comes in ${andList(named)}.` };
  if (askedColour && colours.length && ASKS_ONE.test(question))
    return { ...base, content: `The ${item.title} comes in ${colourText}. I can't see ${askedColour} for it.` };
  if (ASKS_SIZES.test(question) && others.length)
    return { ...base, content: `The ${item.title} comes in ${sizes}${colourText ? `, in ${colourText}` : ""}.` };
  if (ASKS_COLOURS.test(question) && colours.length)
    return { ...base, content: `The ${item.title} comes in ${colourText}${sizes ? `, in ${sizes}` : ""}.` };
  return null;
}

// ── What a shopper needs ─────────────────────────────────────────────────────────────────────

/** Needs said in shoppers' words, and the words product texts use for them. */
const NEEDS: Array<[RegExp, string[]]> = [
  [/\b(rain|rainy|raining|wet|storm)\b/i, ["waterproof", "rain", "water-resistant", "water resistant"]],
  [/\b(cold|winter|freezing|snow)\b/i, ["warm", "insulated", "thermal", "fleece", "wool", "merino"]],
  [/\b(hot|summer|heat)\b/i, ["breathable", "lightweight", "quick-dry", "cooling", "linen"]],
  [/\b(dark|night|evening)\b/i, ["reflective", "lumens", "light", "headlamp"]],
  [/\b(recover|recovery|sore|after a run)\b/i, ["recovery", "compression"]],
  [/\b(long runs?|marathon|ultra|hydrat\w*|thirsty)\b/i, ["hydration", "flask", "bottle", "gel", "carbs"]],
];

/**
 * "Recommend something for running in the rain": products whose own name or description covers
 * the need (rain → waterproof), best matches first. Null when the question names no need.
 */
export function needsAnswer(question: string, catalog: CatalogItem[]): Reply | null {
  // "How heavy is the rain jacket?" is about that product, not a need.
  if (findMentionedCatalogItems(question, products(catalog), 1).length) return null;
  if (!/\b(recommend|suggest|need|want|looking for|something|anything|what should|what (?:do|would) you|good for|best for|ideas?|options?)\b/i.test(question))
    return null;
  const terms = NEEDS.filter(([ask]) => ask.test(question)).flatMap(([, words]) => words);
  if (!terms.length) return null;
  const scored = products(catalog)
    .map((c) => {
      const title = c.title.toLowerCase();
      const text = `${title} ${(c.description || "").toLowerCase()}`;
      const score = terms.reduce((n, t) => n + (title.includes(t) ? 2 : text.includes(t) ? 1 : 0), 0);
      return { c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  const picks = scored.slice(0, 3).map((x) => x.c);
  return {
    content: `For that, I'd look at ${andList(listOf(picks))}.${picks.length > 1 ? " Want details on any of them?" : ""}`,
    items: picks,
    chips: ["Show more", "Cheaper options"],
  };
}
