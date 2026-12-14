/**
 * Two exact answers computed from the shop's own pages, with no model call:
 *  - Size finder: the shopper's measurements against the size chart rows the page reader made
 *    ("Size chart (cm): Size M: Chest 96-101; Waist 81-86").
 *  - Delivery dates: "takes 7 to 10 working days" turned into real dates from today.
 */
import type { SourcePage } from "./types";

const PARTS = ["chest", "bust", "waist", "hips", "hip", "length", "inseam", "neck", "shoulder", "sleeve", "height", "foot", "head"];

type Row = { size: string; ranges: Record<string, [number, number]>; unit: "cm" | "in"; line: string; page: SourcePage };

type PageRow = Omit<Row, "page">;

/**
 * Per-page results kept until the page text changes. Every answer runs the size finder and the
 * delivery-date finder over every page; splitting and matching each page again was most of the
 * time an answer took on a big shop.
 */
function perPageCache<T>(read: (text: string) => T, max = 5000) {
  const store = new Map<string, { text: string; value: T }>();
  return (page: SourcePage): T => {
    const hit = store.get(page.url);
    if (hit && hit.text === page.text) return hit.value;
    const value = read(page.text);
    store.delete(page.url);
    store.set(page.url, { text: page.text, value });
    if (store.size > max) store.delete(store.keys().next().value as string);
    return value;
  };
}

const pageSizeRows = perPageCache((text): PageRow[] => {
  const rows: PageRow[] = [];
  // Most pages have no size chart: skip splitting them at all.
  if (!/size\s+[A-Z0-9]{1,5}(?:\/[A-Z0-9]{1,4})?\s*:/i.test(text)) return rows;
  for (const line of text.split("\n")) {
    const m = line.match(/size\s+([A-Z0-9]{1,5}(?:\/[A-Z0-9]{1,4})?)\s*:\s*(.+)$/i);
    if (!m) continue;
    const unit: "cm" | "in" = /\bin(ch(es)?)?\b|"/i.test(line) && !/\bcm\b/i.test(line) ? "in" : "cm";
    const ranges: Record<string, [number, number]> = {};
    for (const part of m[2].split(/;\s*/)) {
      const p = part.match(/([a-z]+)[^0-9]*?(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?/i);
      if (!p) continue;
      const name = p[1].toLowerCase().replace(/^hip$/, "hips").replace(/^bust$/, "chest");
      if (!PARTS.includes(name) && !PARTS.includes(p[1].toLowerCase())) continue;
      const a = Number(p[2]);
      const b = p[3] ? Number(p[3]) : a;
      ranges[name] = [Math.min(a, b), Math.max(a, b)];
    }
    if (Object.keys(ranges).length) rows.push({ size: m[1].toUpperCase(), ranges, unit, line: line.trim() });
  }
  return rows;
});

/** Size rows from table lines on size-chart pages. */
export function sizeRows(pages: SourcePage[]): Row[] {
  const rows: Row[] = [];
  for (const page of pages) for (const row of pageSizeRows(page)) rows.push({ ...row, page });
  return rows;
}

/** "chest 98cm, waist 33 inches" → { chest: 98 (cm), waist: 83.8 (cm) } */
export function measurements(question: string): Record<string, number> {
  const out: Record<string, number> = {};
  const re = /(chest|bust|waist|hips?|length|inseam|neck|shoulder|sleeve|height|foot|head)[^0-9]{0,12}(\d+(?:\.\d+)?)\s*(cm|centimet(?:er|re)s?|in(?:ch(?:es)?)?|")?|(\d+(?:\.\d+)?)\s*(cm|in(?:ch(?:es)?)?|")\s*(chest|bust|waist|hips?|length|inseam|neck)/gi;
  for (const m of question.matchAll(re)) {
    const name = (m[1] || m[6]).toLowerCase().replace(/^hip$/, "hips").replace(/^bust$/, "chest");
    const value = Number(m[2] || m[4]);
    const unit = (m[3] || m[5] || "").toLowerCase();
    if (!Number.isFinite(value)) continue;
    out[name] = unit.startsWith("in") || unit === '"' ? Math.round(value * 2.54 * 10) / 10 : value;
  }
  return out;
}

/** The size whose chart ranges fit every measurement given, or null when none fits them all. */
export function findSize(question: string, pages: SourcePage[]) {
  const given = measurements(question);
  const names = Object.keys(given);
  if (!names.length) return null;
  const rows = sizeRows(pages).filter((r) => names.every((n) => r.ranges[n]));
  const fits = rows.filter((r) =>
    names.every((n) => {
      const v = r.unit === "in" ? given[n] / 2.54 : given[n];
      const [lo, hi] = r.ranges[n];
      return v >= lo - 0.5 && v <= hi + 0.5;
    }),
  );
  if (!fits.length) return rows.length ? { size: null as string | null, rows } : null;
  const row = fits[0];
  return { size: row.size, row, between: fits.length > 1 ? fits.map((f) => f.size) : null, rows };
}

/** Adds working days (Monday to Friday) or calendar days to a date. */
export function addDays(from: Date, days: number, working: boolean) {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (!working || (wd !== 0 && wd !== 6)) left -= 1;
  }
  return d;
}

const COUNTRY_WORDS = /\b(uk|united kingdom|england|scotland|wales|ireland|eu|europe|usa|us|united states|canada|australia|new zealand|germany|france|spain|italy|netherlands|international|worldwide|pakistan|india|uae)\b/gi;

type DeliveryTime = { min: number; max: number; working: boolean; sentence: string; places: string[] };

/** Delivery times a page states ("7 to 10 working days" in a sentence about delivery). */
const pageDeliveryTimes = perPageCache((text): DeliveryTime[] => {
  const found: DeliveryTime[] = [];
  // No "N days" anywhere on the page: nothing to find, skip splitting it.
  if (!/\d\s*(working|business)?\s*days?/i.test(text)) return found;
  for (const sentence of text.split(/(?<=[.!?])\s+|\n/)) {
    const m = sentence.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(working|business)?\s*days?|(\d{1,2})\s*(working|business)?\s*days?/i);
    if (!m || !/(deliver|ship|arriv|dispatch|post)/i.test(sentence)) continue;
    const min = Number(m[1] || m[4]);
    const max = Number(m[2] || m[4]);
    if (!(min > 0 && max >= min && max <= 60)) continue;
    found.push({ min, max, working: Boolean(m[3] || m[5]), sentence: sentence.trim(), places: (sentence.match(COUNTRY_WORDS) || []).map((c) => c.toLowerCase()) });
  }
  return found;
});

/**
 * "When would it arrive in Canada?" + "Delivery to Canada … usually takes 7 to 10 working days"
 * → dates. Only when the page sentence names the same place the shopper asked about, or the
 * question names no place and the page gives one delivery time only.
 */
export function deliveryWindow(question: string, pages: SourcePage[], now = new Date()) {
  // "How long do I have to return it?", "how long do repairs take?": not about delivery.
  if (/\b(return|returns|refund|refunds|exchange|exchanges|repair|repairs|warranty|guarantee|keep|last|lasts|appointment|session|class|workshop|treatment)\b/i.test(question))
    return null;
  if (!/\b(when|how long|arrive|arrival|delivery time|deliver(ed|y)? by|get it|receive|ship(ping)? time|days? (to|for) (deliver|arrive|ship))\b/i.test(question)) return null;
  const asked = (question.match(COUNTRY_WORDS) || []).map((c) => c.toLowerCase());
  const found: Array<DeliveryTime & { page: SourcePage }> = [];
  for (const page of pages) for (const f of pageDeliveryTimes(page)) found.push({ ...f, page });
  const pick = asked.length
    ? found.find((f) => f.places.some((p) => asked.includes(p)))
    : new Set(found.map((f) => `${f.min}-${f.max}`)).size === 1
      ? found[0]
      : undefined;
  if (!pick) return null;
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return { ...pick, from: fmt(addDays(now, pick.min, pick.working)), to: fmt(addDays(now, pick.max, pick.working)) };
}
