import type { CatalogItem, SourcePage } from "@/lib/types";
import { businessType, packQuestions } from "./business-types";

export type PageKind = "products" | "policies" | "pages";

export type LearnedSummary = {
  pagesCount: number;
  productsCount: number;
  found: string[];
  missing: string[];
};

const KEY_PAGE_CHECKS: Array<{ label: string; pattern: RegExp }> = [
  { label: "Shipping", pattern: /\b(ship|shipping|delivery|dispatch|postage)\b/i },
  { label: "Returns", pattern: /\b(return|returns|refund|refunds|exchange|exchanges)\b/i },
  { label: "FAQ", pattern: /\b(faq|faqs|frequently asked|common questions|help center)\b/i },
  { label: "Contact", pattern: /\b(contact|support@|hello@|customer service|get in touch|hours)\b/i },
  { label: "About", pattern: /\b(about|our story|who we are|mission)\b/i },
  { label: "Size & care", pattern: /\b(size guide|size chart|sizing|care instructions|care guide|washing)\b/i },
];

/** ISO date string (YYYY-MM-DD) for N days ago. */
export function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

/** Summarizes what a chatbot learned from a crawl: pages, products, and key topics found vs missing. */
export function summarizeLearned(
  pages: SourcePage[],
  catalog: CatalogItem[] = [],
): LearnedSummary {
  const sitePages = pages.filter((p) => !p.url.startsWith("welcly://"));
  const catalogProducts = catalog.filter((c) => c.kind === "product").length;
  const productPages = sitePages.filter((p) => pageKind(p.url, p.title) === "products").length;
  const hay = pages
    .map((p) => `${p.url} ${p.title} ${p.text.slice(0, 1200)}`)
    .join("\n");
  const found: string[] = [];
  const missing: string[] = [];
  for (const check of KEY_PAGE_CHECKS) {
    if (check.pattern.test(hay)) found.push(check.label);
    else missing.push(check.label);
  }
  return {
    pagesCount: sitePages.length,
    productsCount: catalogProducts || productPages,
    found,
    missing,
  };
}

export function pageKind(url: string, title: string): PageKind {
  const hay = `${url} ${title}`.toLowerCase();
  if (/product|\/products|catalog|collection/.test(hay)) return "products";
  if (
    /ship|return|refund|policy|privacy|terms|faq|shipping|delivery|hours|contact|size-guide|sizing|care|warranty/.test(
      hay,
    )
  )
    return "policies";
  return "pages";
}

export function groupPages(pages: SourcePage[]) {
  const groups: Record<PageKind, SourcePage[]> = {
    products: [],
    policies: [],
    pages: [],
  };
  for (const page of pages) {
    groups[pageKind(page.url, page.title)].push(page);
  }
  return groups;
}

export function starterQuestions(pages: SourcePage[]) {
  // The kind of business decides which questions come first (business-types.ts); a plain
  // shop's questions fill any gap. Every pick is a topic the pages actually cover.
  const type = businessType(pages);
  const picks = [...packQuestions(type, pages)];
  if (type !== "shop")
    for (const q of packQuestions("shop", pages)) if (!picks.includes(q)) picks.push(q);
  if (!picks.length && pages[0]) picks.push(`What is on ${pages[0].title}?`);
  return picks.slice(0, 4);
}

/** "Not found yet" topics, each opening the Knowledge form ready to fill in. */
export const TOPIC_TEMPLATES: Record<string, { key: string; title: string; content: string }> = {
  Shipping: { key: "shipping", title: "Where do you deliver, and what does it cost?", content: "We deliver to … Delivery costs … and takes … working days." },
  Returns: { key: "returns", title: "What is your returns policy?", content: "You can return … within … days of delivery. Refunds go back to …" },
  FAQ: { key: "faq", title: "", content: "" },
  Contact: { key: "contact", title: "How can I contact you?", content: "Email: …\nPhone: …\nOpening hours: …" },
  About: { key: "about", title: "Who are you?", content: "We are … based in … We make / sell …" },
  "Size & care": { key: "size-care", title: "How do the sizes fit, and how do I care for it?", content: "Sizes run … If you are between sizes, … To care for it, …" },
};
export function topicTemplate(key: string | undefined) {
  return Object.values(TOPIC_TEMPLATES).find((t) => t.key === key) || null;
}
