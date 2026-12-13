import { ownerQas, questionSimilarity } from "./owner-answers";
import type { SourcePage } from "./types";

/**
 * "What customers asked that your site doesn't answer", turned into FAQ entries the owner can put
 * on their own website: their answers to missed questions, minus anything the site already says.
 */
export type FaqItem = { question: string; answer: string };

const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();

/** Enough of an answer to find it again on the site (shorter ones match by chance). */
const PROBE_MIN = 20;

/** The start of an answer, as it would appear on the site once pasted. */
export function answerProbe(answer: string) {
  const probe = norm(answer).slice(0, 80);
  return probe.length >= PROBE_MIN ? probe : "";
}

/**
 * The owner's answers to missed questions, one per question however it was worded, split by
 * whether the crawled website says them yet: `toAdd` is what to put on the site, `onSite` what
 * the owner already put there (found at the latest re-read).
 */
export function faqStatus(pages: SourcePage[]): { toAdd: FaqItem[]; onSite: FaqItem[] } {
  const site = norm(pages.filter((p) => !p.url.startsWith("welcly://")).map((p) => p.text).join("\n"));
  const seen: string[] = [];
  const toAdd: FaqItem[] = [];
  const onSite: FaqItem[] = [];
  for (const qa of ownerQas(pages)) {
    if (seen.some((q) => questionSimilarity(q, qa.question).same)) continue;
    seen.push(qa.question);
    const item = { question: qa.question.trim(), answer: qa.answer.trim() };
    const probe = answerProbe(qa.answer);
    (probe && site.includes(probe) ? onSite : toAdd).push(item);
  }
  return { toAdd, onSite };
}

/** Owner answers whose wording is not on the crawled website yet. */
export function faqSuggestions(pages: SourcePage[]): FaqItem[] {
  return faqStatus(pages).toAdd;
}

/** True when an owner answer already covers this missed question. */
export function answeredByOwner(question: string, pages: SourcePage[]) {
  return ownerQas(pages).some((qa) => {
    const sim = questionSimilarity(question, qa.question);
    return sim.same || sim.score >= 0.6;
  });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function faqText(items: FaqItem[]) {
  return items.map((i) => `${i.question}\n${i.answer}`).join("\n\n");
}

/**
 * Ready-to-paste HTML: a plain FAQ list, plus schema.org FAQPage data so search engines can show
 * the questions. Every value is escaped; "</" is escaped inside the JSON so it cannot end the tag.
 */
export function faqHtml(items: FaqItem[]) {
  const ld = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({
      "@type": "Question",
      name: i.question,
      acceptedAnswer: { "@type": "Answer", text: i.answer },
    })),
  }).replace(/</g, "\\u003c");
  const body = items
    .map((i) => `  <details>\n    <summary>${esc(i.question)}</summary>\n    <p>${esc(i.answer).replace(/\n/g, "<br>")}</p>\n  </details>`)
    .join("\n");
  return `<section class="faq">\n  <h2>Frequently asked questions</h2>\n${body}\n</section>\n<script type="application/ld+json">${ld}</script>`;
}

export type FaqPasteGuide = { name: string; steps: string[]; tip?: string };

/**
 * Where to paste the FAQ on each website builder: on a page of its own, not in the site-wide
 * footer where the chat line goes. Menu names move now and then, so each step names the setting
 * by what the builder's own help calls it.
 */
export const FAQ_PASTE_GUIDES: Record<"shopify" | "wordpress" | "wix" | "squarespace" | "webflow" | "other", FaqPasteGuide> = {
  shopify: {
    name: "Shopify",
    steps: [
      "In Shopify admin, go to Online Store, then Pages, and open your FAQ page (or click Add page and call it FAQ).",
      "In the content box, click the Show HTML button (it looks like <>).",
      "Paste the HTML at the end and click Save.",
    ],
  },
  wordpress: {
    name: "WordPress",
    steps: [
      "Go to Pages and open your FAQ page (or click Add New and call it FAQ).",
      "Click + to add a block, search for Custom HTML and add it.",
      "Paste the HTML into the block and click Update (or Publish).",
    ],
  },
  wix: {
    name: "Wix",
    steps: [
      "Open your FAQ page in the Wix editor (or add a page called FAQ).",
      "Click Add (+), then Text, and add a text box.",
      "Click Copy as text above, paste it into the text box and click Publish.",
    ],
    tip: "Wix shows pasted HTML inside a frame that Google doesn't read as part of your page, so plain text works better on Wix.",
  },
  squarespace: {
    name: "Squarespace",
    steps: [
      "Open your FAQ page and click Edit (or add a page called FAQ).",
      "Click Add block, choose Code and paste the HTML. Make sure Display Source is off.",
      "Click Save.",
    ],
    tip: "No Code block on your plan? Click Copy as text instead and paste it into a Text block.",
  },
  webflow: {
    name: "Webflow",
    steps: [
      "Open your FAQ page in the Designer (or add a page called FAQ).",
      "From the Add panel, drag a Code Embed onto the page.",
      "Paste the HTML, click Save and close, then Publish the site.",
    ],
    tip: "No Code Embed on your plan? Click Copy as text instead and paste it into a Text block.",
  },
  other: {
    name: "your website",
    steps: [
      "Open your FAQ page in your website builder (or add a page called FAQ).",
      "Where the builder lets you add HTML or custom code, paste the HTML and save.",
      "Can't add HTML there? Click Copy as text instead and paste it as normal text.",
    ],
  },
};

export function faqPasteGuide(platform?: string | null): FaqPasteGuide {
  return FAQ_PASTE_GUIDES[(platform || "other") as keyof typeof FAQ_PASTE_GUIDES] || FAQ_PASTE_GUIDES.other;
}
