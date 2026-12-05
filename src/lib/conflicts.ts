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

type Found = { topic: string; value: string; quote: string };

/**
 * The facts one page states, cached per page until its text changes, and per sentence, since
 * headers and footers repeat the same sentences on every page. Studio home runs this on each
 * visit, so after the first visit it costs almost nothing.
 */
const PAGE_FACTS = new Map<string, { text: string; facts: Found[] }>();
const SENTENCE_FACTS = new Map<string, Found[]>();
const CACHE_MAX = 5000;
const TRIGGER = /return|refund|exchange|send (it|them|items?) back|free/i;

function remember<K, V>(map: Map<K, V>, key: K, value: V) {
  map.set(key, value);
  if (map.size > CACHE_MAX) map.delete(map.keys().next().value as K);
}

function sentenceFacts(sentence: string): Found[] {
  const hit = SENTENCE_FACTS.get(sentence);
  if (hit) return hit;
  const facts: Found[] = [];
  for (const { topic, match } of EXTRACTORS) {
    const value = match(sentence);
    if (value) facts.push({ topic, value, quote: sentence });
  }
  remember(SENTENCE_FACTS, sentence, facts);
  return facts;
}

function pageFacts(page: SourcePage): Found[] {
  const hit = PAGE_FACTS.get(page.url);
  if (hit && hit.text === page.text) return hit.facts;
  // Most pages never mention returns or free delivery: skip splitting them at all.
  const facts = TRIGGER.test(page.text)
    ? sentences(page.text).flatMap((s) =>
        TRIGGER.test(s) ? sentenceFacts(s) : [],
      )
    : [];
  PAGE_FACTS.delete(page.url);
  remember(PAGE_FACTS, page.url, { text: page.text, facts });
  return facts;
}

let LAST: { pages: Array<[string, string, string]>; out: Conflict[] } | null =
  null;

/** True when the pages are the same addresses, titles and text as the last call, in order. */
function samePages(pages: SourcePage[], last: Array<[string, string, string]>) {
  if (pages.length !== last.length) return false;
  for (let i = 0; i < pages.length; i++) {
    const [url, title, text] = last[i];
    const p = pages[i];
    if (p.url !== url || p.title !== title || p.text !== text) return false;
  }
  return true;
}

/** Facts that two or more pages state with different values. At most one quote per value. */
export function findConflicts(pages: SourcePage[]): Conflict[] {
  // Studio home asks again on every visit; unchanged pages give the same answer.
  if (LAST && samePages(pages, LAST.pages)) return LAST.out;
  const out = readConflicts(pages);
  LAST = { pages: pages.map((p) => [p.url, p.title, p.text]), out };
  return out;
}

function readConflicts(pages: SourcePage[]): Conflict[] {
  const site = pages.filter((p) => !/products\.json/.test(p.url));
  const perPage = site.map((page) => ({ page, facts: pageFacts(page) }));
  const out: Conflict[] = [];
  for (const { topic } of EXTRACTORS) {
    const byValue = new Map<string, ConflictValue>();
    const pagesWithValues = new Set<string>();
    for (const { page, facts } of perPage) {
      for (const fact of facts) {
        if (fact.topic !== topic) continue;
        pagesWithValues.add(page.url);
        if (!byValue.has(fact.value))
          byValue.set(fact.value, {
            value: fact.value,
            page: page.url.startsWith("welcly://")
              ? "Your notes in Welcly"
              : page.title,
            url: page.url,
            quote: fact.quote,
          });
      }
    }
    // Only a conflict when the different values come from different pages; one page listing
    // several options (standard and express) is a menu, not a mistake.
    if (byValue.size < 2 || pagesWithValues.size < 2) continue;
    out.push({ topic, values: [...byValue.values()].slice(0, 4) });
  }
  return out;
}
