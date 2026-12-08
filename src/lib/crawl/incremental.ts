import { createHash } from "node:crypto";
import type { PageCrawlMeta, SourcePage } from "@/lib/types";

/** Normalizes a page URL for cache/validator matching (strips hash and trailing slash). */
export function canonicalPageUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : u.pathname;
    return `${u.origin.toLowerCase()}${path}${u.search}`;
  } catch {
    return raw.trim().replace(/\/+$/, "");
  }
}

/** Fast 64-bit hex content digest for skipping unchanged pages before chunk re-indexing. */
export function textHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/**
 * True when an already-stored page is still fresh according to the sitemap's <lastmod>
 * (or Shopify's updated_at), meaning we can skip the HTTP fetch and chunk re-indexing completely.
 */
export function shouldSkipByLastmod(
  existingPage: SourcePage | undefined,
  prevMeta: PageCrawlMeta | undefined,
  sitemapLastmod: string | undefined,
): boolean {
  if (!existingPage || !sitemapLastmod) return false;
  const clean = sitemapLastmod.trim();
  if (!clean) return false;
  if (prevMeta?.lastmod && prevMeta.lastmod === clean) return true;
  const modMs = Date.parse(clean);
  const fetchedMs = Date.parse(existingPage.fetched_at);
  if (Number.isFinite(modMs) && Number.isFinite(fetchedMs) && modMs <= fetchedMs) {
    return true;
  }
  return false;
}

export type IncrementalCrawlPlan = {
  /** Stored pages whose <lastmod> did not advance (0 HTTP fetches, 0 re-indexing). */
  unchangedPages: SourcePage[];
  /** URLs that are new, have an updated <lastmod>, or lack <lastmod> (will use ETag / Last-Modified). */
  toFetch: string[];
  /** Updated per-URL metadata map carrying forward unchanged validators and new <lastmod> values. */
  metaByUrl: Record<string, PageCrawlMeta>;
};

/**
 * Partitions discovered URLs into unchanged stored pages vs URLs that need a fetch/revalidation.
 */
export function planIncrementalCrawl(
  urls: string[],
  existingPages: SourcePage[],
  prevMeta: Record<string, PageCrawlMeta> = {},
  sitemapLastmod: Record<string, string> = {},
): IncrementalCrawlPlan {
  const existingByKey = new Map<string, SourcePage>();
  for (const page of existingPages) {
    existingByKey.set(canonicalPageUrl(page.url), page);
  }
  const prevByKey = new Map<string, PageCrawlMeta>();
  for (const [u, meta] of Object.entries(prevMeta)) {
    prevByKey.set(canonicalPageUrl(u), meta);
  }
  const lastmodByKey = new Map<string, string>();
  for (const [u, lm] of Object.entries(sitemapLastmod)) {
    if (lm) lastmodByKey.set(canonicalPageUrl(u), lm);
  }

  const unchangedPages: SourcePage[] = [];
  const toFetch: string[] = [];
  const metaByUrl: Record<string, PageCrawlMeta> = {};

  for (const url of urls) {
    const key = canonicalPageUrl(url);
    const existing = existingByKey.get(key);
    const prev = prevByKey.get(key);
    const lm = lastmodByKey.get(key);
    if (shouldSkipByLastmod(existing, prev, lm)) {
      unchangedPages.push(existing!);
      metaByUrl[key] = {
        ...prev,
        ...(lm ? { lastmod: lm } : {}),
        ...(prev?.hash ? {} : { hash: textHash(existing!.text) }),
      };
    } else {
      toFetch.push(url);
      if (prev || lm) {
        metaByUrl[key] = { ...prev, ...(lm ? { lastmod: lm } : {}) };
      }
    }
  }

  return { unchangedPages, toFetch, metaByUrl };
}

/** Merges new page crawl validators into existing setup metadata while bounding size to 500 entries. */
export function mergePageMeta(
  prev: Record<string, PageCrawlMeta> | undefined,
  updates: Record<string, PageCrawlMeta> | undefined,
  cap = 500,
): Record<string, PageCrawlMeta> {
  const merged: Record<string, PageCrawlMeta> = {};
  for (const [k, v] of Object.entries(prev || {})) {
    merged[canonicalPageUrl(k)] = v;
  }
  for (const [k, v] of Object.entries(updates || {})) {
    const key = canonicalPageUrl(k);
    merged[key] = { ...merged[key], ...v };
  }
  const entries = Object.entries(merged);
  if (entries.length <= cap) return merged;
  return Object.fromEntries(entries.slice(entries.length - cap));
}
