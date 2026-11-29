import type { CatalogItem, SourcePage } from "@/lib/types";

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
  const blob = pages.map((page) => `${page.title}\n${page.text}`).join("\n");
  const found: Array<[RegExp, string]> = [
    [/ship|deliver|canada/i, "Do you ship to Canada?"],
    [/hour|open|tuesday|monday|sunday/i, "What are your opening hours?"],
    [/return|refund/i, "Can I return something?"],
    [/dog|visit/i, "Are dogs welcome?"],
    [/price|\$|cost/i, "What does it cost?"],
  ];
  const picks = found
    .filter(([pattern]) => pattern.test(blob))
    .map(([, q]) => q);
  if (!picks.length && pages[0]) picks.push(`What is on ${pages[0].title}?`);
  return picks.slice(0, 4);
}
