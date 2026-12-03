import { ownerQas, questionSimilarity } from "./owner-answers";
import type { SourcePage } from "./types";

/**
 * "What customers asked that your site doesn't answer", turned into FAQ entries the owner can put
 * on their own website: their answers to missed questions, minus anything the site already says.
 */
export type FaqItem = { question: string; answer: string };

const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();

/** Owner answers whose wording is not on the crawled website yet. */
export function faqSuggestions(pages: SourcePage[]): FaqItem[] {
  const site = norm(pages.filter((p) => !p.url.startsWith("welcly://")).map((p) => p.text).join("\n"));
  const seen: string[] = [];
  return ownerQas(pages)
    .filter((qa) => {
      // Already on the site (the owner added it after we read the site): nothing to suggest.
      const probe = norm(qa.answer).slice(0, 80);
      if (probe.length >= 20 && site.includes(probe)) return false;
      // One entry per question, however it was worded.
      if (seen.some((q) => questionSimilarity(q, qa.question).same)) return false;
      seen.push(qa.question);
      return true;
    })
    .map((qa) => ({ question: qa.question.trim(), answer: qa.answer.trim() }));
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
