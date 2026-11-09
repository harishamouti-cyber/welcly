import { randomUUID } from "node:crypto";
import {
  fetchPublicWithUrl,
  normalizeSite,
  shopNameFrom,
} from "@/lib/crawler";
import type { CatalogItem, ShopBrand, SourcePage } from "@/lib/types";
import {
  catalogTextFromItems,
  extractBrandTheme,
  extractJsonLdCatalog,
  extractOpenGraphProduct,
  mergeCatalog,
  parseShopifyProductsJson,
} from "@/lib/catalog";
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
  catalog?: CatalogItem[];
  brand?: ShopBrand;
};

function fingerprint(text: string) {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .slice(0, 360);
}

async function readShopifyCatalogItems(home: URL, host: string) {
  const items: CatalogItem[] = [];
  const seen = new Set<string>();
  const fetchedAt = new Date().toISOString();
  for (let page = 1; page <= 6 && items.length < 200; page++) {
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
      );
      const batch = parseShopifyProductsJson(payload, home.origin, fetchedAt);
      if (!batch.length) break;
      for (const item of batch) {
        const key = item.id.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        items.push(item);
      }
    } catch {
      break;
    }
  }
  return items;
}

async function fetchPage(
  href: string,
  host: string,
  shopId: string,
): Promise<{ page: SourcePage; catalog: CatalogItem[] } | null> {
  try {
    const fetched = await fetchPublicWithUrl(new URL(href), host);
    let page = extractReadable(fetched.body, fetched.finalUrl.href);
    if (page.text.length < 120) {
      const jina = await readViaJina(fetched.finalUrl.href);
      if (jina && jina.length > page.text.length)
        page = { ...page, text: jina };
    }
    if (page.text.length < 40) return null;
    const fetchedAt = new Date().toISOString();
    const catalog = mergeCatalog(
      extractJsonLdCatalog(fetched.body, fetched.finalUrl.href, fetchedAt),
      (() => {
        const og = extractOpenGraphProduct(
          fetched.body,
          fetched.finalUrl.href,
          fetchedAt,
        );
        return og ? [og] : [];
      })(),
    );
    return {
      page: {
        id: randomUUID(),
        shop_id: shopId,
        url: fetched.finalUrl.href,
        title: page.title || fetched.finalUrl.pathname,
        text: page.text,
        fetched_at: fetchedAt,
      },
      catalog,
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

  const fetchedAt = new Date().toISOString();
  const brand = extractBrandTheme(first.body, home.href);
  let catalog = mergeCatalog(
    extractJsonLdCatalog(first.body, home.href, fetchedAt),
    [],
  );

  const pages: SourcePage[] = [
    {
      id: randomUUID(),
      shop_id: shopId,
      url: home.href,
      title: extracted.title,
      text: extracted.text,
      fetched_at: fetchedAt,
    },
  ];

  const shopifyPromise = readShopifyCatalogItems(home, host);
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

  const [shopifyItems, discovered] = await Promise.all([
    shopifyPromise,
    discoverPromise,
  ]);
  catalog = mergeCatalog(catalog, shopifyItems);

  if (catalog.some((item) => item.kind === "product")) {
    pages.push({
      id: randomUUID(),
      shop_id: shopId,
      url: new URL("/products.json", home.origin).href,
      title: "Products",
      text: catalogTextFromItems(catalog),
      fetched_at: fetchedAt,
    });
  }

  const remaining = discovered.filter(
    (u) => !pages.some((p) => p.url === u) && u !== home.href,
  );
  const priority = remaining.filter((u) =>
    /shipping|return|refund|faq|about|policy|contact|hours|delivery|service|menu|treatment/i.test(
      u,
    ),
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
    catalog,
    brand,
  };
}

/** Background tick: crawl the next batch from the queue. */
export async function continueCrawl(opts: {
  shopId: string;
  siteUrl: string;
  queue: string[];
  existingUrls: string[];
  existingFingerprints: string[];
}): Promise<CrawlBatchResult & { newCatalog: CatalogItem[] }> {
  const home = normalizeSite(opts.siteUrl);
  const host = home.hostname;
  const fps = new Set(opts.existingFingerprints);
  const have = new Set(opts.existingUrls);
  const queue = [...opts.queue];
  const pages: SourcePage[] = [];
  const newCatalog: CatalogItem[] = [];
  let skipped = 0;
  const batch = queue.splice(0, CRAWL_BATCH_SIZE);

  for (let i = 0; i < batch.length; i += 4) {
    const slice = batch.slice(i, i + 4);
    const results = await Promise.all(
      slice.map((u) => fetchPage(u, host, opts.shopId)),
    );
    for (const result of results) {
      if (!result) {
        skipped++;
        continue;
      }
      const fp = fingerprint(result.page.text);
      if (fps.has(fp) || have.has(result.page.url)) {
        skipped++;
        continue;
      }
      fps.add(fp);
      have.add(result.page.url);
      pages.push(result.page);
      newCatalog.push(...result.catalog);
    }
  }

  return {
    name: "",
    url: home.href,
    pages,
    queue,
    done: opts.existingUrls.length + pages.length,
    total: Math.min(
      CRAWL_PAGE_CAP,
      opts.existingUrls.length + pages.length + queue.length,
    ),
    skipped,
    finished: queue.length === 0,
    newCatalog,
  };
}

export { fingerprint };

/** Refresh Shopify/JSON-LD product catalog without a full site re-crawl. */
export async function refreshCatalog(siteUrl: string): Promise<{
  catalog: CatalogItem[];
  brand: ShopBrand;
}> {
  const home = normalizeSite(siteUrl);
  const first = await fetchPublicWithUrl(home, home.hostname);
  const brand = extractBrandTheme(first.body, first.finalUrl.href);
  const fetchedAt = new Date().toISOString();
  const fromHtml = extractJsonLdCatalog(
    first.body,
    first.finalUrl.href,
    fetchedAt,
  );
  const shopify = await readShopifyCatalogItems(first.finalUrl, home.hostname);
  return {
    catalog: mergeCatalog(fromHtml, shopify),
    brand,
  };
}
