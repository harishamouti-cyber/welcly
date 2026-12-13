/**
 * Christmas cut-offs: from November to Christmas Eve, if the shop's own site states a last order
 * date for Christmas, the chat offers "What's the last order date for Christmas?" first, so
 * shoppers find it before it's too late. Nothing is offered when the site doesn't say, or once
 * the stated date has passed.
 */
export const CUTOFF_QUESTION = "What’s the last order date for Christmas?";

const MONTHS: Record<string, number> = { nov: 10, november: 10, dec: 11, december: 11 };
const FESTIVE = /\b(christmas|xmas|x-mas|festive|holiday)\b/i;
const CUTOFF = /\b(last (?:order|posting|dispatch|delivery|shipping)|order (?:by|before)|ordered (?:by|before)|cut-?off|in time for)\b/i;
const DATE =
  /\b(\d{1,2})(?:st|nd|rd|th)?\s+(nov(?:ember)?|dec(?:ember)?)\b|\b(nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;

/** From 1 November to 24 December. */
export function inChristmasSeason(now = new Date()) {
  const m = now.getUTCMonth();
  return m === 10 || (m === 11 && now.getUTCDate() <= 24);
}

/**
 * The first sentence on the site that gives a Christmas last order date still to come, with that
 * date, or null. "Order by 18th December for Christmas delivery" counts until the end of the 18th.
 */
export function christmasCutoff(
  texts: string[],
  now = new Date(),
  { includePast = false } = {},
): { sentence: string; date: string; passed: boolean } | null {
  for (const text of texts) {
    const sentences = text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/);
    for (const raw of sentences) {
      const s = raw.trim();
      if (s.length > 280 || !FESTIVE.test(s) || !CUTOFF.test(s)) continue;
      const d = s.match(DATE);
      if (!d) continue;
      const day = Number(d[1] || d[4]);
      const month = MONTHS[(d[2] || d[3]).toLowerCase().replace(/\.$/, "")];
      if (!day || day > 31 || month == null) continue;
      const end = Date.UTC(now.getUTCFullYear(), month, day, 23, 59, 59);
      const passed = end < now.getTime();
      if (passed && !includePast) continue;
      return { sentence: s, date: `${day} ${month === 11 ? "December" : "November"}`, passed };
    }
  }
  return null;
}

/** "Will it arrive for Christmas?", "last order date for Xmas?": ordering in time for Christmas. */
export function isChristmasOrderQuestion(question: string) {
  return (
    /\b(christmas|xmas|x-mas)\b/i.test(question) &&
    /\b(order|ordering|arrive|arrival|deliver|delivery|delivered|post|posting|ship|shipping|dispatch|deadline|cut-?off|last (?:day|date)|in time|get it)\b/i.test(question)
  );
}
