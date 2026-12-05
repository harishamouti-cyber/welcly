/** Small, pure numbers for the Studio dashboard. */

const DAY = 86_400_000;

/** Count of timestamps in the last 7 days and the 7 days before, with the change. */
export function weekCompare(timestamps: string[], now = Date.now()) {
  let thisWeek = 0;
  let lastWeek = 0;
  for (const iso of timestamps) {
    const t = Date.parse(iso);
    if (Number.isNaN(t) || t > now) continue;
    const age = now - t;
    if (age < 7 * DAY) thisWeek += 1;
    else if (age < 14 * DAY) lastWeek += 1;
  }
  return { thisWeek, lastWeek, change: thisWeek - lastWeek };
}

/** Plain words for a week-on-week change, or null when there is nothing to compare. */
export function changeLabel(c: { thisWeek: number; lastWeek: number; change: number }) {
  if (!c.thisWeek && !c.lastWeek) return null;
  if (!c.change) return "Same as last week";
  if (!c.lastWeek) return `Up from 0 last week`;
  const pct = Math.round((Math.abs(c.change) / c.lastWeek) * 100);
  return `${c.change > 0 ? "Up" : "Down"} ${pct}% on last week`;
}

/** Chats per hour of the day (0–23) in the viewer's time zone, or a given offset for tests. */
export function hourCounts(timestamps: string[], hourOf: (d: Date) => number = (d) => d.getHours()) {
  const counts = Array.from({ length: 24 }, () => 0);
  for (const iso of timestamps) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    counts[hourOf(d)] += 1;
  }
  return counts;
}

/** The busiest run of hours, as "2pm–5pm", or null without data. */
export function busiestWindow(counts: number[], width = 3) {
  if (!counts.some(Boolean)) return null;
  let best = 0;
  let bestStart = 0;
  for (let start = 0; start < 24; start += 1) {
    let sum = 0;
    for (let i = 0; i < width; i += 1) sum += counts[(start + i) % 24];
    if (sum > best) {
      best = sum;
      bestStart = start;
    }
  }
  return `${hourLabel(bestStart)}–${hourLabel((bestStart + width) % 24)}`;
}

export function hourLabel(h: number) {
  if (h === 0) return "12am";
  if (h === 12) return "12pm";
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}
