/**
 * Ready answers on product pages: the chat's opening suggestions on a product page are about
 * that product, and only about what its own page says ("How does it fit?" only when the page
 * talks about fit), so every suggestion has an answer waiting. Questions the owner approved for
 * that product come first, since shoppers really asked them.
 */
import { isProductPath } from "./nudge";
import { productPath } from "./product-qa";
import type { CatalogItem, SourcePage } from "./types";

/** At most this many suggestions: more is a wall of buttons in a small chat window. */
export const MAX_PAGE_QUESTIONS = 3;

type Topic = { has: RegExp; question: (name: string) => string };

/** In order of what shoppers ask most before buying. */
const TOPICS: Topic[] = [
  {
    has: /\b(true to size|fits? (?:small|large|big|true|snug|loose|relaxed)|size (?:up|down)|runs? (?:small|large|big)|size guide|sizing|(?:model|she|he) (?:is|wears))\b/i,
    question: (n) => `How does ${n} fit?`,
  },
  {
    has: /\b(made (?:from|of|with)|\d{2,3}% ?[a-z]+|materials?|fabric|cotton|linen|wool|leather|silk|cashmere|stoneware|ceramic|porcelain|stainless steel|solid (?:oak|wood|walnut))\b/i,
    question: (n) => `What is ${n} made of?`,
  },
  {
    has: /\b(ingredients?|allergens?|contains (?:nuts|gluten|dairy|milk|soy|eggs?))\b/i,
    question: (n) => `What are the ingredients in ${n}?`,
  },
  {
    has: /\b(dishwasher[- ]safe|dishwasher)\b/i,
    question: (n) => `Is ${n} dishwasher safe?`,
  },
  {
    has: /\b(machine wash(?:able)?|hand wash|dry clean|tumble dry|care instructions|washing instructions|wipe clean)\b/i,
    question: (n) => `How do I care for ${n}?`,
  },
  {
    has: /\b(dimensions|measures|measurements|\d+(?:\.\d+)?\s?(?:cm|mm)\b|\d+(?:\.\d+)?\s?inch(?:es)?\b)/i,
    question: (n) => `What size is ${n}?`,
  },
  {
    has: /\b(ships? (?:in|within)|dispatch(?:ed|es)? (?:in|within)|made to order|delivered (?:in|within))\b/i,
    question: (n) => `When would ${n} arrive?`,
  },
];

/** "Linen Apron – Sage | Lili Studio" → "the Linen Apron"; long names become "it". */
export function shortName(title: string) {
  const name = title.split(/\s+[|–—-]\s+/)[0].trim();
  if (!name || name.length > 32 || /[?!]/.test(name)) return "it";
  return /^(?:the|a|an)\s/i.test(name) ? name : `the ${name}`;
}

/** True when the page is one of the shop's products: in the product list, or a product address. */
export function isProductPage(url: string, catalog: CatalogItem[]) {
  const path = productPath(url);
  if (!path) return false;
  return catalog.some((c) => productPath(c.url) === path) || isProductPath(path);
}

/**
 * Up to three questions for the product page the shopper is on: approved ones first, then one
 * per topic the page's own text covers. Empty when the page isn't a product or isn't stored.
 */
export function productPageQuestions(
  page: Pick<SourcePage, "url" | "title" | "text"> | null,
  catalog: CatalogItem[],
  approved: Array<{ question: string }> = [],
): string[] {
  if (!page || !isProductPage(page.url, catalog)) return [];
  const item = catalog.find((c) => productPath(c.url) === productPath(page.url));
  const name = shortName(item?.title || page.title || "");
  const out: string[] = [];
  const add = (q: string) => {
    const key = q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (q && !out.some((o) => o.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === key)) out.push(q);
  };
  for (const a of approved.slice(0, 2)) add(a.question.trim());
  for (const topic of TOPICS) {
    if (out.length >= MAX_PAGE_QUESTIONS) break;
    if (topic.has.test(page.text)) add(topic.question(name));
  }
  return out.slice(0, MAX_PAGE_QUESTIONS);
}
