import type { SourcePage } from "@/lib/types";

export type PageKind = "products" | "policies" | "pages";

export function pageKind(url: string, title: string): PageKind {
  const hay = `${url} ${title}`.toLowerCase();
  if (/product|\/products|catalog|collection/.test(hay)) return "products";
  if (
    /ship|return|refund|policy|privacy|terms|faq|shipping|delivery|hours|contact/.test(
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
