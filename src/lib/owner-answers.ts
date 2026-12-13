import { fold } from "./search-terms";
import type { SourcePage } from "./types";

/**
 * "Fix this answer" learns everywhere. Each fix is stored as an owner Q&A page
 * (`Q: question\nA: answer`). A visitor question is compared with every fixed question by the
 * words that carry its meaning (with simple word forms and shop synonyms folded together):
 *
 *   same     the same question in other words: the owner's answer is given as written
 *   similar  overlapping: the owner's answer goes first to the model and overrides the pages
 *
 * Different specifics never match: "ship to Canada" and "ship to Australia" share only "ship".
 */

export type OwnerAnswer = {
  page: SourcePage;
  question: string;
  answer: string;
  score: number;
  same: boolean;
};

/** Words that do not change what is being asked. */
const FILLER = new Set(
  (
    "a an the do does did you your yours we our us i me my is are was were be been can could would will shall should " +
    "what which who whom when where why how to of in on at for from by with about any some there here it its this that " +
    "these those and or if have has had get got please tell know want like just also still really very " +
    "policy item items thing things something product products stuff ok okay hi hello hey thanks thank need need to"
  ).split(" "),
);

/** Shop words that mean the same thing for matching purposes. */
const SAME: Record<string, string> = {
  ship: "ship", shipping: "ship", shipped: "ship", ships: "ship", deliver: "ship", delivery: "ship", delivering: "ship",
  delivered: "ship", post: "ship", postage: "ship", send: "ship", sending: "ship", dispatch: "ship",
  return: "return", returns: "return", returning: "return", refund: "return", refunds: "return", exchange: "return",
  exchanges: "return", send_back: "return",
  open: "open", opening: "open", opens: "open", hours: "open", closed: "open", close: "open", closing: "open",
  price: "price", prices: "price", cost: "price", costs: "price", charge: "price", fee: "price", fees: "price",
  size: "size", sizes: "size", sizing: "size", fit: "size", fits: "size",
  stock: "stock", available: "stock", availability: "stock", sold: "stock",
  pay: "pay", payment: "pay", payments: "pay", card: "pay", cards: "pay", paypal: "pay",
  contact: "contact", phone: "contact", email: "contact", call: "contact", reach: "contact",
  address: "location", location: "location", located: "location", find: "location", directions: "location",
  discount: "discount", discounts: "discount", code: "discount", coupon: "discount", promo: "discount", sale: "sale",
  dog: "dog", dogs: "dog", pet: "dog", pets: "dog",
  long: "time", take: "time", takes: "time", days: "time", time: "time",
  free: "free",
  much: "price", expensive: "price", cheap: "price",
};

/**
 * One form per word, so "wrap", "wraps" and "wrapping" (or "bake", "baked", "baking") meet:
 * endings come off, a doubled last letter is undone ("wrapp" → "wrap") and a final "e" is
 * dropped from both sides ("bake" → "bak", like "baking" → "bak").
 */
export function stemWord(w: string) {
  if (SAME[w]) return SAME[w];
  let s = w;
  if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 5 && s.endsWith("eed")) s = s.slice(0, -1); // "agreed" → "agree", not "need"
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 4 && /(?:ss|sh|ch|x|z|o)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !/(?:ss|us|is)$/.test(s)) s = s.slice(0, -1);
  if (s !== w && /([bdfgklmnprtz])\1$/.test(s) && !/(?:ll|ss|zz|ff)$/.test(s)) s = s.slice(0, -1);
  if (s.length > 3 && s.endsWith("e") && !s.endsWith("ee")) s = s.slice(0, -1);
  return SAME[s] || s;
}
const stem = stemWord;

export function meaningWords(text: string): Set<string> {
  const words = fold(text).replace(/['’]/g, "").match(/[a-z0-9]+/g) || [];
  return new Set(words.filter((w) => !FILLER.has(w)).map(stem).filter((w) => w.length > 1));
}

export function questionSimilarity(a: string, b: string) {
  const A = meaningWords(a);
  const B = meaningWords(b);
  if (!A.size || !B.size) return { score: 0, same: false };
  const both = [...A].filter((w) => B.has(w)).length;
  let score = both / new Set([...A, ...B]).size;
  // Everything the owner's question asks is in the visitor's ("return" inside "return a bag I
  // opened"): close enough for the fix to go first, though not the same question.
  if (both === B.size && score < 0.4) score = 0.4;
  // The same question: every meaning word matches, or nearly all of them for longer questions.
  const same = score >= 0.99 || (score >= 0.75 && both >= 3);
  return { score, same };
}

/** The owner's fixed answers stored as Q&A pages. */
export function ownerQas(pages: SourcePage[]) {
  return pages.flatMap((page) => {
    if (!page.url.startsWith("welcly://knowledge/")) return [];
    const m = page.text.match(/^Q:\s*([^\n]+)\nA:\s*([\s\S]+)$/);
    if (!m) return [];
    // Inbox replies saved before a fix stored "Q: … A: …" inside the answer: keep the answer only.
    const answer = m[2].trim().replace(/^Q:[^\n]*\nA:\s*/, "").trim();
    return answer ? [{ page, question: m[1].trim(), answer }] : [];
  });
}

/** The best owner answer for a question, if it is the same question or a close one. */
export function matchOwnerAnswer(question: string, pages: SourcePage[]): OwnerAnswer | null {
  let best: OwnerAnswer | null = null;
  for (const qa of ownerQas(pages)) {
    const { score, same } = questionSimilarity(question, qa.question);
    if (score < 0.4) continue;
    if (!best || score > best.score) best = { ...qa, score, same };
  }
  return best;
}
