import type { TrustReportSummary } from "./types";
import { checkedBadge } from "./types";

/** Width of a string of 12px system-ui text, close enough to size the badge without a font. */
function textWidth(text: string) {
  let w = 0;
  for (const ch of text) w += /[il.,:'!| ]/.test(ch) ? 3.6 : /[mwMW]/.test(ch) ? 10 : /[A-Z0-9]/.test(ch) ? 7.8 : 6.6;
  return Math.ceil(w);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * The words on a shop's public badge. Numbers appear only when the last check made nothing up
 * (same rule as the "Checked" label in the chat); otherwise the badge states only the promise.
 */
export function badgeText(report: TrustReportSummary | undefined) {
  const checked = checkedBadge(report);
  return checked
    ? `Checked: ${checked.passed} of ${checked.total} right, 0 made up`
    : "Answers only from this shop's own pages";
}

/** A small, quiet SVG badge: a tick, the words, and "Welcly". Tokens from WELCLY-DESIGN.md. */
export function badgeSvg(text: string, theme: "light" | "dark" = "light") {
  const bg = theme === "dark" ? "#1D1D1F" : "#FFFFFF";
  const line = theme === "dark" ? "#3A3A3C" : "#E8E6E1";
  const ink = theme === "dark" ? "#FCFCFA" : "#1D1D1F";
  const mute = theme === "dark" ? "#A1A1A6" : "#6E6E73";
  const brand = "Welcly";
  const left = 30;
  const tw = textWidth(text);
  const gap = 10;
  const bw = textWidth(brand);
  const width = left + tw + gap + 1 + gap + bw + 12;
  const height = 28;
  const divider = left + tw + gap;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(text)}, by ${brand}">
<title>${esc(text)}, by ${brand}</title>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${bg}" stroke="${line}"/>
<circle cx="16" cy="14" r="7" fill="#2D5BFF"/>
<path d="M12.8 14.2l2.2 2.2 4.2-4.6" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
<g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif" font-size="12">
<text x="${left}" y="18" fill="${ink}" font-weight="500">${esc(text)}</text>
<rect x="${divider}" y="7" width="1" height="14" fill="${line}"/>
<text x="${divider + 1 + gap}" y="18" fill="${mute}" font-weight="600">${brand}</text>
</g>
</svg>`;
}
