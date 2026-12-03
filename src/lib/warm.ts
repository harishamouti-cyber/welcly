import { getPages } from "./store";
import type { Shop, SourcePage } from "./types";

/**
 * Keeps a chat server ready. When a visitor opens (or hovers) the chat bubble, the widget pings
 * the chat route, which loads its code, opens the database connection and reads the shop's pages
 * before the first question arrives. Pages stay in this server's memory for a short time, keyed
 * by the shop's last read, so a re-read site is never served from old pages.
 */
const PAGES_TTL_MS = 30_000;
type Entry = { key: string; pages: SourcePage[]; until: number };
const g = globalThis as typeof globalThis & { __welclyPages?: Map<string, Entry> };
const cache = (g.__welclyPages ||= new Map<string, Entry>());

function versionOf(shop: Shop) {
  return `${shop.last_synced_at || ""}:${shop.crawl_pages_done ?? ""}:${shop.crawl_status || ""}`;
}

export async function pagesFor(shop: Shop): Promise<SourcePage[]> {
  const key = versionOf(shop);
  const hit = cache.get(shop.id);
  if (hit && hit.key === key && hit.until > Date.now()) return hit.pages;
  const pages = await getPages(shop.id);
  cache.set(shop.id, { key, pages, until: Date.now() + PAGES_TTL_MS });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return pages;
}

export function forgetPages(shopId: string) {
  cache.delete(shopId);
}
