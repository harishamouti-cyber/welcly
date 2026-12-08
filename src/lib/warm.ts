import { getPages } from "./store";
import type { Shop, SourcePage } from "./types";

/**
 * Keeps a chat server ready. When a visitor opens (or hovers) the chat bubble, the widget pings
 * the chat route, which loads its code, opens the database connection and reads the shop's pages
 * before the first question arrives. Pages stay in this server's memory for 60s, keyed by the
 * shop's last read, with in-flight deduplication so concurrent bursts trigger only 1 DB read.
 */
const PAGES_TTL_MS = 60_000;
type Entry = { key: string; pages: SourcePage[]; until: number };
const g = globalThis as typeof globalThis & {
  __welclyPages?: Map<string, Entry>;
  __welclyPagesInFlight?: Map<string, Promise<SourcePage[]>>;
};
const cache = (g.__welclyPages ||= new Map<string, Entry>());
const inFlight = (g.__welclyPagesInFlight ||= new Map<string, Promise<SourcePage[]>>());

function versionOf(shop: Shop) {
  return `${shop.last_synced_at || ""}:${shop.crawl_pages_done ?? ""}:${shop.crawl_status || ""}`;
}

export async function pagesFor(shop: Shop): Promise<SourcePage[]> {
  const key = versionOf(shop);
  const hit = cache.get(shop.id);
  if (hit && hit.key === key && hit.until > Date.now()) return hit.pages;

  const flightKey = `${shop.id}:${key}`;
  const pending = inFlight.get(flightKey);
  if (pending) return pending;

  const task = (async () => {
    const pages = await getPages(shop.id);
    cache.set(shop.id, { key, pages, until: Date.now() + PAGES_TTL_MS });
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    return pages;
  })();

  inFlight.set(flightKey, task);
  try {
    return await task;
  } finally {
    inFlight.delete(flightKey);
  }
}

export function forgetPages(shopId: string) {
  cache.delete(shopId);
}
