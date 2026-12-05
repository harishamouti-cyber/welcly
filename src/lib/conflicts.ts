/**
 * "Two of your pages disagree": finds facts the shop states differently on different pages, so
 * the owner can fix the page that's wrong before a shopper gets the wrong one. Only clear, simple
 * facts are compared (the return window and the free-delivery threshold). Sentences about special
 * cases (sale items, faulty goods, warranties) are left out, since those often differ on purpose.
 */
import type { SourcePage } from "./types";

export type ConflictValue = {
  value: string;
  page: string;
  url: string;
  quote: string;
};
export type Conflict = { topic: string; values: ConflictValue[] };

const SPECIAL_CASE =
  /\b(sale|clearance|final|faulty|damaged?|defect|warranty|guarantee|report|business days?|working days?|personali[sz]ed|custom|made to order|gift card|voucher)\b/i;

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9£$€"'(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 320);
}

const WORD_NUMBERS: Record<string, number> = {
  seven: 7,
  fourteen: 14,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  sixty: 60,
  ninety: 90,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  eight: 8,
  twelve: 12,
};

/** "30 days", "14-day", "thirty days", "2 weeks" → days. */
function windowDays(sentence: string): number | null {
  const m = sentence.match(
    /\b(\d{1,3}|seven|fourteen|fifteen|twenty|thirty|sixty|ninety|one|two|three|four|eight|twelve)[\s-]*(day|days|week|weeks|month|months)\b/i,
  );
  if (!m) return null;
  const n = /^\d+$/.test(m[1])
    ? Number(m[1])
    : WORD_NUMBERS[m[1].toLowerCase()];
  if (!n) return null;
  const unit = m[2].toLowerCase();
  const days = unit.startsWith("week")
    ? n * 7
    : unit.startsWith("month")
      ? n * 30
      : n;
  return days > 0 && days <= 365 ? days : null;
}

/** "Free delivery on orders over £50" → "£50". */
function freeThreshold(sentence: string): string | null {
  // "Free delivery on orders over £50" and "UK delivery is free on orders over £35".
  if (
    !/\bfree\b/i.test(sentence) ||
    !/\b(shipping|delivery|postage)\b/i.test(sentence)
  )
    return null;
  const m = sentence.match(
    /(?:over|above|from|of|exceeding|orders? over|spend(?:ing)?)\s*([£$€])\s?(\d{1,5}(?:[.,]\d{2})?)/i,
  );
  if (!m) return null;
  return `${m[1]}${Number(m[2].replace(",", ".")).toString()}`;
}

type Extractor = { topic: string; match: (s: string) => string | null };

const EXTRACTORS: Extractor[] = [
  {
    topic: "Return window",
    match: (s) => {
      if (
        !/\b(return(s|ed|ing)?|refund(s|ed)?|exchange[sd]?|send (it|them|items?) back)\b/i.test(
          s,
        ) ||
        SPECIAL_CASE.test(s)
      )
        return null;
      const days = windowDays(s);
      return days ? `${days} days` : null;
    },
  },
  {
    topic: "Free delivery from",
    match: (s) => (SPECIAL_CASE.test(s) ? null : freeThreshold(s)),
  },
];

/** Facts that two or more pages state with different values. At most one quote per value. */
export function findConflicts(pages: SourcePage[]): Conflict[] {
  const site = pages.filter((p) => !/products\.json/.test(p.url));
  const out: Conflict[] = [];
  for (const { topic, match } of EXTRACTORS) {
    const byValue = new Map<string, ConflictValue>();
    const pagesByValue = new Map<string, Set<string>>();
    for (const page of site) {
      for (const sentence of sentences(page.text)) {
        const value = match(sentence);
        if (!value) continue;
        if (!byValue.has(value))
          byValue.set(value, {
            value,
            page: page.url.startsWith("welcly://")
              ? "Your notes in Welcly"
              : page.title,
            url: page.url,
            quote: sentence,
          });
        const set = pagesByValue.get(value) || new Set<string>();
        set.add(page.url);
        pagesByValue.set(value, set);
      }
    }
    if (byValue.size < 2) continue;
    // Only a conflict when the different values come from different pages; one page listing
    // several options (standard and express) is a menu, not a mistake.
    const allPages = new Set([...pagesByValue.values()].flatMap((s) => [...s]));
    if (allPages.size < 2) continue;
    out.push({ topic, values: [...byValue.values()].slice(0, 4) });
  }
  return out;
}
