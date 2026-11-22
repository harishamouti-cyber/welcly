import type { CatalogItem, SourcePage } from "./types";

/** What changed on the shop's website between two reads. */
export type SiteChanges = {
  prices: { title: string; from: string; to: string }[];
  updated: string[];
  added: string[];
  removed: string[];
};

const norm = (text: string) => text.replace(/\s+/g, " ").trim();
const isSitePage = (p: SourcePage) => !p.url.startsWith("welcly://");

/**
 * Compares two reads. A page whose text differs is "updated"; a new URL is "added". Pages are
 * only "removed" when the new read finished, so a read that is still running doesn't report
 * pages it simply hasn't reached yet.
 */
export function diffSite(
  before: { pages: SourcePage[]; catalog: CatalogItem[] },
  after: { pages: SourcePage[]; catalog: CatalogItem[]; finished: boolean },
): SiteChanges {
  const oldPages = new Map(before.pages.filter(isSitePage).map((p) => [p.url, p]));
  const newPages = after.pages.filter(isSitePage);
  const updated: string[] = [];
  const added: string[] = [];
  for (const page of newPages) {
    const old = oldPages.get(page.url);
    if (!old) added.push(page.title);
    else if (norm(old.text) !== norm(page.text)) updated.push(page.title);
  }
  const seen = new Set(newPages.map((p) => p.url));
  const removed = after.finished ? [...oldPages.values()].filter((p) => !seen.has(p.url)).map((p) => p.title) : [];

  const oldItems = new Map(before.catalog.map((c) => [c.id || c.url, c]));
  const prices = after.catalog.flatMap((item) => {
    const old = oldItems.get(item.id || item.url);
    return old?.price && item.price && old.price !== item.price ? [{ title: item.title, from: old.price, to: item.price }] : [];
  });
  return { prices, updated, added, removed };
}

const list = (xs: string[], max = 3) =>
  xs.length > max ? `${xs.slice(0, max).join(", ")} and ${xs.length - max} more` : xs.join(", ");

/** One plain sentence for the Studio and the owner's email. Null when nothing changed. */
export function changeSummary(c: SiteChanges): string | null {
  const parts: string[] = [];
  if (c.prices.length)
    parts.push(
      `${c.prices.length} ${c.prices.length === 1 ? "price" : "prices"} changed (${list(c.prices.map((p) => `${p.title} ${p.from} → ${p.to}`))})`,
    );
  if (c.updated.length) parts.push(`${c.updated.length} ${c.updated.length === 1 ? "page" : "pages"} updated (${list(c.updated)})`);
  if (c.added.length) parts.push(`${c.added.length} new ${c.added.length === 1 ? "page" : "pages"} (${list(c.added)})`);
  if (c.removed.length) parts.push(`${c.removed.length} ${c.removed.length === 1 ? "page" : "pages"} gone (${list(c.removed)})`);
  if (!parts.length) return null;
  return `${parts.join(", ")}. Your chatbot already uses the new version.`;
}
