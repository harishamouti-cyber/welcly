/**
 * Service businesses (salons, clinics, cafés, studios): a page that lists services with prices
 * ("Men's cut £25 (30 mins)") is read line by line, so "how much is a men's cut?" gets that one
 * line, "how long does balayage take?" gets the line with its duration, and "what are your
 * prices?" gets the whole list. Every answer is the page's own line, word for word.
 */
import type { SourcePage } from "./types";

export type PriceLine = { name: string; text: string; page: SourcePage };

const PRICE = /(?:from\s+)?[£$€]\s?\d[\d,]*(?:\.\d{2})?/i;
const DURATION = /\b\d+(?:\.\d+)?\s*(?:mins?|minutes?|hrs?|hours?)\b|\b(?:half|an|one|two|three) hours?\b/i;

/** Ways shoppers and price lists name the same thing. */
const SAME: Record<string, string> = {
  kid: "child", kids: "child", child: "child", children: "child", childrens: "child", junior: "child", juniors: "child",
  haircut: "cut", haircuts: "cut", cuts: "cut", trim: "cut",
  men: "men", mens: "men", gents: "men", gent: "men", male: "men",
  women: "women", womens: "women", ladies: "women", lady: "women", female: "women",
  colour: "colour", color: "colour", colours: "colour", colors: "colour", dye: "colour",
  nail: "nail", nails: "nail", manicure: "manicure", manicures: "manicure", pedicure: "pedicure", pedicures: "pedicure",
  massage: "massage", massages: "massage", facial: "facial", facials: "facial",
};
const FILLER = new Set(
  "how much what does do is are the a an for your you cost costs price prices pricing charge long take takes it get have of to on in with and or can i my me whats what's".split(" "),
);

function topic(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().replace(/['’]s\b/g, "s").match(/[a-z]+/g) || []) {
    if (FILLER.has(raw) || raw.length < 2) continue;
    const w = SAME[raw] || raw.replace(/(?<=[a-z]{3})s$/, "");
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

/** Each line of a price list, when the page has at least three. */
export function priceLines(page: SourcePage): PriceLine[] {
  const parts = page.text
    .split(/\n+|(?<=[.!?)])\s+(?=[A-Z])/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const out: PriceLine[] = [];
  for (const text of parts) {
    const at = text.search(PRICE);
    if (at <= 0 || text.length > 160) continue;
    const name = text.slice(0, at).replace(/[\s:–—-]+$/, "").trim();
    if (name.length < 2 || name.length > 80) continue;
    out.push({ name, text, page });
  }
  return out.length >= 3 ? out : [];
}

/** "How much is…", "how long does… take", or "what are your prices". */
export function servicePriceQuestion(question: string) {
  const price = /\b(how much|cost|costs|price|prices|pricing|charge|rates?)\b/i.test(question);
  const duration = /\b(how long|duration|take|takes|minutes|hours)\b/i.test(question);
  const list = /\b(prices|price list|pricing|menu|rates|all your (?:services|treatments))\b/i.test(question) && !/\b(of|for) (?:a|an|the)\b/i.test(question);
  return price || duration ? { duration: duration && !price, list } : null;
}

/**
 * The price list's line(s) for the service asked about, the whole list when asked for prices in
 * general, or null when the list doesn't name that service (never a near guess).
 */
export function servicePriceAnswer(question: string, pages: SourcePage[]): { lines: PriceLine[]; list: boolean } | null {
  const kind = servicePriceQuestion(question);
  if (!kind) return null;
  const page = pages.find((p) => /^https?:/.test(p.url) && priceLines(p).length);
  if (!page) return null;
  const lines = priceLines(page);
  const asked = topic(question);
  if (kind.list && !asked.some((w) => lines.some((l) => topic(l.name).includes(w)))) return { lines: lines.slice(0, 12), list: true };
  if (!asked.length) return null;
  const scored = lines
    .map((l) => {
      const have = topic(l.name);
      return { l, all: asked.every((w) => have.includes(w)), extra: have.length - asked.length };
    })
    .filter((x) => x.all && (!kind.duration || DURATION.test(x.l.text)));
  if (!scored.length) return null;
  // The closest names first ("men's cut" before "men's cut and beard trim"); at most two.
  const best = Math.min(...scored.map((x) => x.extra));
  return { lines: scored.filter((x) => x.extra === best).slice(0, 2).map((x) => x.l), list: false };
}
