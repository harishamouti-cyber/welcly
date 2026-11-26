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
import { discoverSiteUrls, urlExcluded, CRAWL_BATCH_SIZE, CRAWL_PAGE_CAP } from "./discover";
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
  /** Soft notice when the site blocked some reads but Mae still started. */
  notice?: string;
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

/** Shopify's storefront password screen: never store it as shop content. */
export function isPasswordGate(text: string, url = "") {
  return (
    /\/password(?:[/?#]|$)/.test(new URL(url || "https://x.invalid").pathname) ||
    /this store is password protected|enter store password|use the password to enter the store/i.test(text)
  );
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
    if (isPasswordGate(page.text, fetched.finalUrl.href)) return null;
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
export async function seedCrawl(
  input: string,
  shopId: string,
  excluded: string[] = [],
): Promise<CrawlBatchResult> {
  const initial = normalizeSite(input);
  let home = initial;
  let host = initial.hostname;
  let html = "";
  let brand: ShopBrand = {
    logo_url: null,
    brand_color: null,
    brand_font: null,
  };
  let extracted = {
    title: host,
    text: "",
    siteName: "",
    links: [] as { href: string; text: string }[],
  };
  let blocked = false;

  try {
    const first = await fetchPublicWithUrl(initial, initial.hostname);
    home = first.finalUrl;
    host = home.hostname;
    html = first.body;
    brand = extractBrandTheme(first.body, home.href);
    extracted = extractReadable(first.body, home.href);
  } catch {
    blocked = true;
  }

  if (extracted.text.length < 60) {
    const jina = await readViaJina(home.href);
    if (jina && jina.length > extracted.text.length) {
      extracted = {
        ...extracted,
        text: jina,
        title: extracted.title || host,
      };
    }
  }

  const fetchedAt = new Date().toISOString();
  let catalog = html
    ? mergeCatalog(extractJsonLdCatalog(html, home.href, fetchedAt), [])
    : [];

  const shopifyItems = await readShopifyCatalogItems(home, host);
  catalog = mergeCatalog(catalog, shopifyItems);

  const pages: SourcePage[] = [];
  const gated = isPasswordGate(extracted.text, home.href);
  if (extracted.text.length >= 40 && !gated) {
    pages.push({
      id: randomUUID(),
      shop_id: shopId,
      url: home.href,
      title: extracted.title || host,
      text: extracted.text,
      fetched_at: fetchedAt,
    });
  }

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

  if (!pages.length) {
    throw new Error(
      gated
        ? "This store is password protected, so its pages are not public yet. Remove the storefront password in Shopify (Online Store > Preferences), then try again."
        : blocked
        ? "That site blocked our first read. Try a public shipping or FAQ page, or our sample shop."
        : "We could not find enough readable text. Try a public about, shipping, or FAQ page.",
    );
  }

  let discovered: string[] = extracted.links.map((l) => l.href).filter(Boolean);
  if (html) {
    discovered = await Promise.race([
      discoverSiteUrls(home, html, extracted.links, excluded),
      new Promise<string[]>((resolve) =>
        setTimeout(() => resolve(discovered.slice(0, 40)), 2500),
      ),
    ]);
  }

  const remaining = discovered.filter(
    (u) =>
      !pages.some((p) => p.url === u) &&
      u !== home.href &&
      !urlExcluded(u, excluded),
  );
  const priority = remaining.filter((u) =>
    /shipping|return|refund|faq|about|policy|contact|hours|delivery|service|menu|treatment/i.test(
      u,
    ),
  );
  const rest = remaining.filter((u) => !priority.includes(u));
  const queue = [...priority, ...rest].slice(0, CRAWL_PAGE_CAP);

  const notice = blocked
    ? "Some pages were blocked. Mae started from what was public — products and reachable pages."
    : extracted.text.length < 120 && catalog.length
      ? "Homepage text was thin. Mae leaned on the product catalog and will keep reading."
      : undefined;

  return {
    name: shopNameFrom(extracted.siteName || extracted.title || host),
    url: new URL("/", home.origin).href,
    pages,
    queue,
    done: pages.length,
    total: Math.min(CRAWL_PAGE_CAP, pages.length + queue.length),
    skipped: 0,
    finished: queue.length === 0,
    catalog,
    brand,
    notice,
  };
}

/** Background tick: crawl the next batch from the queue. */
export async function continueCrawl(opts: {
  shopId: string;
  siteUrl: string;
  queue: string[];
  existingUrls: string[];
  existingFingerprints: string[];
  excluded?: string[];
}): Promise<CrawlBatchResult & { newCatalog: CatalogItem[] }> {
  const home = normalizeSite(opts.siteUrl);
  const host = home.hostname;
  const fps = new Set(opts.existingFingerprints);
  const have = new Set(opts.existingUrls);
  const queue = opts.queue.filter((u) => !urlExcluded(u, opts.excluded));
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
