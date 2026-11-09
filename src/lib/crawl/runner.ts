import { randomUUID } from "node:crypto";
import {
  fetchPublicWithUrl,
  normalizeSite,
  productLine,
  shopNameFrom,
} from "@/lib/crawler";
import type { SourcePage } from "@/lib/types";
import { extractReadable } from "./extract";
import { discoverSiteUrls, CRAWL_BATCH_SIZE, CRAWL_PAGE_CAP } from "./discover";
import { readViaJina } from "./jina";

export type CrawlBatchResult = {
  name: string;
  url: string;
  pages: SourcePage[];
  queue: string[];
  done: number;
  total: number;
  skipped: number;
  finished: boolean;
};

function fingerprint(text: string) {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .slice(0, 360);
}

async function readShopifyCatalog(home: URL, host: string) {
  const lines: string[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= 6 && lines.length < 200; page++) {
    try {
      const payload = JSON.parse(
        (
          await fetchPublicWithUrl(
            new URL(`/products.json?limit=250&page=${page}`, home.origin),
            host,
            0,
            "application/json",
          )
        ).body,
      ) as {
        products?: Parameters<typeof productLine>[0][];
      };
      const products = payload.products || [];
      if (!products.length) break;
      for (const product of products) {
        const key = String(product.handle || product.id || product.title || "");
        if (!key || seen.has(key)) continue;
        const line = productLine(product);
        if (!line) continue;
        seen.add(key);
        lines.push(line);
      }
    } catch {
      break;
    }
  }
  return lines.join("\n").slice(0, 48000);
}

async function fetchPage(
  href: string,
  host: string,
  shopId: string,
): Promise<SourcePage | null> {
  try {
    const fetched = await fetchPublicWithUrl(new URL(href), host);
    let page = extractReadable(fetched.body, fetched.finalUrl.href);
    if (page.text.length < 120) {
      const jina = await readViaJina(fetched.finalUrl.href);
      if (jina && jina.length > page.text.length)
        page = { ...page, text: jina };
    }
    if (page.text.length < 40) return null;
    return {
      id: randomUUID(),
      shop_id: shopId,
      url: fetched.finalUrl.href,
      title: page.title || fetched.finalUrl.pathname,
      text: page.text,
      fetched_at: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Fast first pass so create can open the dashboard quickly.
 * Homepage (+ Shopify catalog when present). Full URL discovery
 * and deeper page reads continue in background crawl ticks.
 */
export async function seedCrawl(input: string, shopId: string): Promise<CrawlBatchResult> {
  const initial = normalizeSite(input);
  const first = await fetchPublicWithUrl(initial, initial.hostname);
  const home = first.finalUrl;
  const host = home.hostname;
  const extracted = extractReadable(first.body, home.href);
  if (extracted.text.length < 60)
    throw new Error(
      "We could not find enough readable text. Try a public about, shipping, or FAQ page.",
    );

  const pages: SourcePage[] = [
    {
      id: randomUUID(),
      shop_id: shopId,
      url: home.href,
      title: extracted.title,
      text: extracted.text,
      fetched_at: new Date().toISOString(),
    },
  ];

  // Catalog in parallel with a short discovery timeout so create stays snappy.
  const catalogPromise = readShopifyCatalog(home, host);
  const discoverPromise = Promise.race([
    discoverSiteUrls(home, first.body, extracted.links),
    new Promise<string[]>((resolve) =>
      setTimeout(
        () =>
          resolve(
            extracted.links
              .map((link) => link.href)
              .filter(Boolean)
              .slice(0, 40),
          ),
        2500,
      ),
    ),
  ]);

  const [catalog, discovered] = await Promise.all([
    catalogPromise,
    discoverPromise,
  ]);

  if (catalog.length > 80) {
    pages.push({
      id: randomUUID(),
      shop_id: shopId,
      url: new URL("/products.json", home.origin).href,
      title: "Products",
      text: catalog,
      fetched_at: new Date().toISOString(),
    });
  }

  const remaining = discovered.filter(
    (u) => !pages.some((p) => p.url === u) && u !== home.href,
  );
  // Prefer a few high-signal pages first so the clerk has answers early.
  const priority = remaining.filter((u) =>
    /shipping|return|refund|faq|about|policy|contact|hours|delivery/i.test(u),
  );
  const rest = remaining.filter((u) => !priority.includes(u));
  const queue = [...priority, ...rest].slice(0, CRAWL_PAGE_CAP);

  return {
    name: shopNameFrom(extracted.siteName || extracted.title),
    url: new URL("/", home.origin).href,
    pages,
    queue,
    done: pages.length,
    total: Math.min(CRAWL_PAGE_CAP, pages.length + queue.length),
    skipped: 0,
    finished: queue.length === 0,
  };
}

/** Background tick: crawl the next batch from the queue. */
export async function continueCrawl(opts: {
  shopId: string;
  siteUrl: string;
  queue: string[];
  existingUrls: string[];
  existingFingerprints: string[];
}): Promise<CrawlBatchResult> {
  const home = normalizeSite(opts.siteUrl);
  const host = home.hostname;
  const fps = new Set(opts.existingFingerprints);
  const have = new Set(opts.existingUrls);
  const queue = [...opts.queue];
  const pages: SourcePage[] = [];
  let skipped = 0;
  const batch = queue.splice(0, CRAWL_BATCH_SIZE);

  for (let i = 0; i < batch.length; i += 4) {
    const slice = batch.slice(i, i + 4);
    const results = await Promise.all(
      slice.map((u) => fetchPage(u, host, opts.shopId)),
    );
    for (const page of results) {
      if (!page) {
        skipped++;
        continue;
      }
      const fp = fingerprint(page.text);
      if (have.has(page.url) || fps.has(fp)) {
        skipped++;
        continue;
      }
      have.add(page.url);
      fps.add(fp);
      pages.push(page);
    }
  }

  const done = opts.existingUrls.length + pages.length;
  return {
    name: shopNameFrom(home.hostname),
    url: new URL("/", home.origin).href,
    pages,
    queue: queue.slice(0, Math.max(0, CRAWL_PAGE_CAP - done)),
    done,
    total: Math.min(CRAWL_PAGE_CAP, done + queue.length),
    skipped,
    finished: queue.length === 0 || done >= CRAWL_PAGE_CAP,
  };
}

export { fingerprint };
