import { randomUUID } from "node:crypto";
import {
  fetchPublicWithUrl,
  normalizeSite,
  sameSiteHost,
  shopNameFrom,
} from "@/lib/crawler";
import type { CatalogItem, PageCrawlMeta, ShopBrand, SourcePage } from "@/lib/types";
import {
  catalogPageTextsFromItems,
  detectCurrency,
  extractBrandTheme,
  extractJsonLdCatalog,
  extractOpenGraphProduct,
  mergeCatalog,
  parseShopifyProductsJson,
  parseWooProductsJson,
} from "@/lib/catalog";
import { extractReadable } from "./extract";
import {
  discoverSiteUrls,
  urlExcluded,
  CRAWL_BATCH_SIZE,
  crawlPageCap,
  isPdfUrl,
} from "./discover";
import {
  canonicalPageUrl,
  mergePageMeta,
  planIncrementalCrawl,
  textHash,
} from "./incremental";
import { readViaJina } from "./jina";
import { detectPlatform, type SitePlatform } from "@/lib/platform";
import { displayPath, type CrawlProgress } from "@/lib/create-progress";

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
  jsHeavy?: boolean;
  /** The website builder the homepage was made with, when it's clear. */
  platform?: SitePlatform | null;
  /** Soft notice when the site blocked some reads or rendered mostly via JS. */
  notice?: string;
  /** Updated per-URL HTTP validators & content hashes for incremental crawls. */
  pageMeta?: Record<string, PageCrawlMeta>;
  /** Pages preserved unchanged via sitemap <lastmod>, HTTP 304, or matching content hash. */
  unchangedCount?: number;
  /** Subset of pages whose content actually changed (only these need re-indexing). */
  changedPages?: SourcePage[];
};

const CRAWL_PRODUCT_CAP = Math.max(
  100,
  Math.min(2500, Number(process.env.WELCLY_CRAWL_PRODUCT_CAP) || 1000),
);

function fingerprint(text: string) {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .slice(0, 360);
}

/**
 * Detects JavaScript-rendered SPA shells where static HTML has almost no real
 * readable shop content (e.g. empty #root / #__next containers + many scripts).
 */
export function detectJsHeavy(html: string, staticTextLength: number): boolean {
  if (!html || staticTextLength >= 320) return false;
  const scriptCount = (html.match(/<script[\s>]/gi) || []).length;
  const hasSpaRoot =
    /<div[^>]+id=["'](?:root|app|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(html) ||
    /__NEXT_DATA__|window\.__INITIAL_STATE__|enable javascript|javascript is required|you need to enable javascript/i.test(
      html,
    );
  return (staticTextLength < 140 && scriptCount >= 4) || (hasSpaRoot && staticTextLength < 260);
}

async function readShopifyCatalogItems(
  home: URL,
  host: string,
  currency: string | null,
  collectionHandles: string[] = [],
) {
  const items: CatalogItem[] = [];
  const seen = new Set<string>();
  const fetchedAt = new Date().toISOString();
  const started = Date.now();
  const addBatch = (batch: CatalogItem[]) => {
    let added = 0;
    for (const item of batch) {
      const key = item.id.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
      added++;
      if (items.length >= CRAWL_PRODUCT_CAP) break;
    }
    return added;
  };

  for (let page = 1; page <= 10 && items.length < CRAWL_PRODUCT_CAP; page++) {
    if (Date.now() - started > 12000) break;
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
      ) as { products?: unknown[] };
      const rawCount = Array.isArray(payload.products) ? payload.products.length : 0;
      if (!rawCount) break;
      addBatch(parseShopifyProductsJson(payload, home.origin, fetchedAt, currency));
      if (rawCount < 250) break;
    } catch {
      break;
    }
  }

  // Supplement from collection product feeds when /products.json was partial or hidden.
  if (items.length < 250 && Date.now() - started < 12000) {
    const handles = [
      ...new Set(
        collectionHandles
          .map((h) => h.trim().toLowerCase())
          .filter((h) => h && /^[a-z0-9-_]+$/i.test(h)),
      ),
    ].slice(0, 6);
    // All collection feeds at once (they used to wait on each other): a store that refuses or
    // stalls them costs one wait, not six. Added in the original order, so results are the same.
    const feeds = await Promise.all(
      handles.map((handle) =>
        fetchPublicWithUrl(
          new URL(`/collections/${handle}/products.json?limit=250`, home.origin),
          host,
          0,
          "application/json",
        )
          .then((r) => JSON.parse(r.body) as unknown)
          .catch(() => null),
      ),
    );
    for (const payload of feeds) {
      if (items.length >= CRAWL_PRODUCT_CAP) break;
      if (payload) addBatch(parseShopifyProductsJson(payload, home.origin, fetchedAt, currency));
    }
  }

  // WooCommerce Store API fallback when the site is not Shopify.
  if (!items.length && Date.now() - started < 12000) {
    for (let page = 1; page <= 5 && items.length < CRAWL_PRODUCT_CAP; page++) {
      if (Date.now() - started > 14000) break;
      try {
        const payload = JSON.parse(
          (
            await fetchPublicWithUrl(
              new URL(`/wp-json/wc/store/v1/products?per_page=100&page=${page}`, home.origin),
              host,
              0,
              "application/json",
            )
          ).body,
        );
        const batch = parseWooProductsJson(payload, home.origin, fetchedAt);
        if (!batch.length) break;
        addBatch(batch);
        if (batch.length < 100) break;
      } catch {
        break;
      }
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

/** At most this many PDFs per site: menus, size guides and price lists, not whole catalogues. */
export const MAX_SITE_PDFS = 10;

/** A PDF on the shop's own site, read like a page. Its title is the file name, tidied. */
async function fetchPdfPage(href: string, host: string, shopId: string): Promise<SourcePage | null> {
  try {
    const fetched = await fetchPublicWithUrl(new URL(href), host, 0, "application/pdf");
    if (!fetched.bytes?.length) return null;
    const { pdfText } = await import("@/lib/pdf");
    const { text } = await pdfText(fetched.bytes);
    const clean = text.slice(0, 26000);
    if (clean.length < 40) return null;
    const file = decodeURIComponent(fetched.finalUrl.pathname.split("/").pop() || "Document")
      .replace(/\.pdf$/i, "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      id: randomUUID(),
      shop_id: shopId,
      url: fetched.finalUrl.href,
      title: `${file.charAt(0).toUpperCase()}${file.slice(1)} (PDF)`.slice(0, 160),
      text: clean,
      fetched_at: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function fetchPage(
  href: string,
  host: string,
  shopId: string,
  prevMeta?: PageCrawlMeta,
  existingPage?: SourcePage,
): Promise<{
  page: SourcePage;
  catalog: CatalogItem[];
  pdfLinks?: string[];
  meta?: PageCrawlMeta;
  unchanged?: boolean;
} | null> {
  if (isPdfUrl(href)) {
    const page = await fetchPdfPage(href, host, shopId);
    if (!page) return null;
    const hash = textHash(page.text);
    const unchanged = Boolean(existingPage && prevMeta?.hash && prevMeta.hash === hash);
    return {
      page: unchanged ? existingPage! : page,
      catalog: [],
      unchanged,
      meta: { ...prevMeta, hash },
    };
  }
  try {
    const fetched = await fetchPublicWithUrl(
      new URL(href),
      host,
      0,
      "text/html",
      false,
      existingPage && (prevMeta?.etag || prevMeta?.last_modified)
        ? { etag: prevMeta.etag, lastModified: prevMeta.last_modified }
        : undefined,
    );
    if (fetched.notModified && existingPage) {
      return {
        page: existingPage,
        catalog: [],
        unchanged: true,
        meta: {
          ...prevMeta,
          ...(fetched.etag ? { etag: fetched.etag } : {}),
          ...(fetched.lastModified ? { last_modified: fetched.lastModified } : {}),
          hash: prevMeta?.hash || textHash(existingPage.text),
        },
      };
    }
    let page = extractReadable(fetched.body, fetched.finalUrl.href);
    if (page.text.length < 120) {
      const jina = await readViaJina(fetched.finalUrl.href);
      if (jina && jina.length > page.text.length)
        page = { ...page, text: jina };
    }
    if (page.text.length < 40) return null;
    if (isPasswordGate(page.text, fetched.finalUrl.href)) return null;
    const fetchedAt = new Date().toISOString();
    const hash = textHash(page.text);
    const meta: PageCrawlMeta = {
      ...prevMeta,
      ...(fetched.etag ? { etag: fetched.etag } : {}),
      ...(fetched.lastModified ? { last_modified: fetched.lastModified } : {}),
      hash,
    };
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
    if (existingPage && prevMeta?.hash && prevMeta.hash === hash) {
      return { page: existingPage, catalog, unchanged: true, meta };
    }
    // PDFs this page links to on the same site (a size guide on a product page, a menu).
    const pdfLinks = page.links
      .map((l) => {
        try {
          return new URL(l.href, fetched.finalUrl).href.split("#")[0];
        } catch {
          return "";
        }
      })
      .filter((u) => u && isPdfUrl(u) && new URL(u).hostname.replace(/^www\./, "") === host.replace(/^www\./, ""))
      .slice(0, 5);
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
      pdfLinks,
      meta,
      unchanged: false,
    };
  } catch {
    return null;
  }
}

/**
 * Fast first pass so create can open the dashboard quickly.
 * Homepage (+ full Shopify catalog when present) + sitemap discovery.
 * Deeper page reads continue in background crawl ticks.
 */
export async function seedCrawl(
  input: string,
  shopId: string,
  excluded: string[] = [],
  onProgress?: (event: CrawlProgress) => void,
  incremental?: {
    existingPages?: SourcePage[];
    prevPageMeta?: Record<string, PageCrawlMeta>;
  },
): Promise<CrawlBatchResult> {
  const report = (event: CrawlProgress) => {
    try {
      onProgress?.(event);
    } catch {
      /* progress is best effort; the crawl never fails because of it */
    }
  };
  const cap = crawlPageCap();
  const initial = normalizeSite(input);
  let home = initial;
  let host = initial.hostname;
  let html = "";
  let homeEtag: string | null = null;
  let homeLastMod: string | null = null;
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
    homeEtag = first.etag || null;
    homeLastMod = first.lastModified || null;
    brand = extractBrandTheme(first.body, home.href);
    extracted = extractReadable(first.body, home.href);
  } catch {
    blocked = true;
  }

  const staticTextLength = extracted.text.length;
  const jsHeavy = !blocked && detectJsHeavy(html, staticTextLength);
  let usedJina = false;

  if (extracted.text.length < 60) {
    const jina = await readViaJina(home.href);
    if (jina && jina.length > extracted.text.length) {
      usedJina = true;
      extracted = {
        ...extracted,
        text: jina,
        title: extracted.title || host,
      };
    }
  }

  const fetchedAt = new Date().toISOString();
  const detectedCurrency = detectCurrency(html);
  let catalog = html
    ? mergeCatalog(extractJsonLdCatalog(html, home.href, fetchedAt), [])
    : [];

  const collectionHandlesFromLinks = extracted.links
    .map((l) => l.href.match(/\/collections\/([^/?#]+)/i)?.[1] || "")
    .filter(Boolean);

  // The product feeds and the site's link map don't depend on each other: start both now and
  // show the home page straight away, instead of reading products, then links, in turn.
  const shopifyItemsPromise = readShopifyCatalogItems(
    home,
    host,
    detectedCurrency,
    collectionHandlesFromLinks,
  );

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
    report({ kind: "page", title: extracted.title || host });
  }

  // Home page links as full addresses on this site ("/contact/" -> https://shop/contact/), once each.
  let discovered: string[] = [
    ...new Set(
      extracted.links.flatMap((l) => {
        try {
          const u = new URL(l.href, home);
          u.hash = "";
          return sameSiteHost(u.hostname, host) && /^https?:$/.test(u.protocol) ? [u.href] : [];
        } catch {
          return [];
        }
      }),
    ),
  ];
  const sitemapLastmod: Record<string, string> = {};
  const discoveredPromise: Promise<string[]> =
    html || !blocked
      ? Promise.race([
          discoverSiteUrls(home, html, extracted.links, excluded, sitemapLastmod),
          // Out of time: every link on the home page, not just the first 80. Footer links (delivery,
          // returns, FAQ, contact) come last in the HTML, and they are the pages owners need most;
          // the policy-first sort below puts them at the front and the cap still applies.
          new Promise<string[]>((resolve) => setTimeout(() => resolve(discovered), 9000)),
        ]).catch(() => discovered)
      : Promise.resolve(discovered);

  catalog = mergeCatalog(catalog, await shopifyItemsPromise);

  if (catalog.some((item) => item.kind === "product")) {
    const chunks = catalogPageTextsFromItems(catalog);
    chunks.forEach((text, idx) => {
      const partUrl =
        idx === 0
          ? new URL("/products.json", home.origin).href
          : new URL(`/products.json?part=${idx + 1}`, home.origin).href;
      pages.push({
        id: randomUUID(),
        shop_id: shopId,
        url: partUrl,
        title: idx === 0 ? "Products" : `Products (${idx + 1})`,
        text,
        fetched_at: fetchedAt,
      });
    });
  }

  const productTotal = catalog.filter((item) => item.kind === "product").length;
  if (productTotal) report({ kind: "products", count: productTotal });

  if (!pages.length) {
    throw new Error(
      gated
        ? "This store is password protected, so its pages are not public yet. Remove the storefront password in Shopify (Online Store > Preferences), then try again."
        : jsHeavy
          ? "This site renders its content in JavaScript, so its static pages were empty and no public product feed was found. Paste a static FAQ/policy page or upload your policies in Knowledge."
          : blocked
            ? "That site blocked our first read. Try a public shipping or FAQ page, or our sample shop."
            : "We could not find enough readable text. Try a public about, shipping, or FAQ page.",
    );
  }

  report({ kind: "looking" });
  discovered = await discoveredPromise;

  const remaining = [...new Set(discovered)].filter(
    (u) =>
      !pages.some((p) => p.url === u) &&
      u !== home.href &&
      !urlExcluded(u, excluded),
  );
  const priority = remaining.filter((u) =>
    /shipping|return|refund|exchange|faq|about|our-story|policy|terms|privacy|contact|hours|delivery|size-guide|sizing|care|warranty|service|menu|treatment/i.test(
      u,
    ),
  );
  const rest = remaining.filter((u) => !priority.includes(u));
  let queue = [...priority, ...rest].slice(0, cap);

  // Incremental diffing: preserve stored pages whose sitemap <lastmod> / content hash did not change.
  const existingPages = incremental?.existingPages || [];
  const prevMeta = incremental?.prevPageMeta || {};
  const existingByKey = new Map(existingPages.map((p) => [canonicalPageUrl(p.url), p]));
  const metaUpdates: Record<string, PageCrawlMeta> = {};
  const changedPages: SourcePage[] = [];
  let unchangedCount = 0;

  for (const p of pages) {
    const key = canonicalPageUrl(p.url);
    const hash = textHash(p.text);
    const prev = existingByKey.get(key);
    const prevHash = prevMeta[key]?.hash || (prev ? textHash(prev.text) : undefined);
    metaUpdates[key] = {
      ...prevMeta[key],
      ...(p.url === home.href && homeEtag ? { etag: homeEtag } : {}),
      ...(p.url === home.href && homeLastMod ? { last_modified: homeLastMod } : {}),
      hash,
    };
    if (prev && prevHash === hash) {
      unchangedCount++;
    } else {
      changedPages.push(p);
    }
  }

  if (existingPages.length) {
    const plan = planIncrementalCrawl(queue, existingPages, prevMeta, sitemapLastmod);
    if (plan.unchangedPages.length) {
      pages.push(...plan.unchangedPages);
      unchangedCount += plan.unchangedPages.length;
    }
    queue = plan.toFetch;
    Object.assign(metaUpdates, plan.metaByUrl);
  } else {
    for (const [u, lm] of Object.entries(sitemapLastmod)) {
      if (lm) metaUpdates[canonicalPageUrl(u)] = { lastmod: lm };
    }
  }
  const pageMeta = mergePageMeta(prevMeta, metaUpdates);

  report({
    kind: "links",
    // Same cap as the total below, so the number shown never drops when setup finishes.
    count: Math.max(0, Math.min(cap, pages.length + queue.length) - pages.length),
    paths: queue
      .map(displayPath)
      .filter((p) => p && p !== "/")
      .slice(0, 12),
  });

  const productCount = catalog.filter((c) => c.kind === "product").length;
  let notice: string | undefined;
  if (jsHeavy) {
    const readable: string[] = [];
    if (usedJina) readable.push("a rendered copy of the homepage");
    if (productCount) readable.push(`${productCount} products from the catalog feed`);
    if (queue.length) readable.push(`${queue.length} queued links`);
    notice = readable.length
      ? `This site renders most pages with JavaScript, so static HTML was nearly empty. Readable so far: ${readable.join(", ")}. Client-rendered pages may still be missed — add key policies or FAQs in Knowledge if needed.`
      : "This site renders most pages with JavaScript, so static HTML was nearly empty. Add your shipping, returns, and FAQ text in Knowledge so your chatbot can answer reliably.";
  } else if (blocked) {
    notice =
      "Some pages were blocked by the site. Your chatbot started from the public product catalog and reachable pages — add any missing policies in Knowledge.";
  } else if (staticTextLength < 120 && productCount) {
    notice =
      "Homepage text was thin. Your chatbot leaned on the product catalog and will keep reading queued pages.";
  }

  return {
    name: shopNameFrom(extracted.siteName || extracted.title || host),
    url: new URL("/", home.origin).href,
    pages,
    queue,
    done: pages.length,
    total: Math.min(cap, pages.length + queue.length),
    skipped: 0,
    finished: queue.length === 0,
    catalog,
    brand,
    jsHeavy,
    platform: detectPlatform(html),
    notice,
    pageMeta,
    unchangedCount,
    changedPages,
  };
}

/** Background tick: crawl the next batch from the queue with conditional HTTP caching & 8x concurrency. */
export async function continueCrawl(opts: {
  shopId: string;
  siteUrl: string;
  queue: string[];
  existingUrls: string[];
  existingFingerprints: string[];
  excluded?: string[];
  existingPages?: SourcePage[];
  prevPageMeta?: Record<string, PageCrawlMeta>;
}): Promise<CrawlBatchResult & { newCatalog: CatalogItem[] }> {
  const cap = crawlPageCap();
  const home = normalizeSite(opts.siteUrl);
  const host = home.hostname;
  const fps = new Set(opts.existingFingerprints);
  const have = new Set(opts.existingUrls);
  const existingByKey = new Map(
    (opts.existingPages || []).map((p) => [canonicalPageUrl(p.url), p]),
  );
  const prevMeta = opts.prevPageMeta || {};
  const queue = opts.queue.filter((u) => !urlExcluded(u, opts.excluded));
  const pages: SourcePage[] = [];
  const newCatalog: CatalogItem[] = [];
  const metaUpdates: Record<string, PageCrawlMeta> = {};
  let skipped = 0;
  let unchangedCount = 0;
  const batch = queue.splice(0, CRAWL_BATCH_SIZE);

  for (let i = 0; i < batch.length; i += 8) {
    const slice = batch.slice(i, i + 8);
    const results = await Promise.all(
      slice.map((u) => {
        const key = canonicalPageUrl(u);
        return fetchPage(u, host, opts.shopId, prevMeta[key], existingByKey.get(key));
      }),
    );
    for (const result of results) {
      if (!result) {
        skipped++;
        continue;
      }
      const key = canonicalPageUrl(result.page.url);
      if (result.meta) metaUpdates[key] = result.meta;
      if (result.unchanged) {
        unchangedCount++;
        newCatalog.push(...result.catalog);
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
      // Queue linked PDFs, up to the per-site limit and the page cap.
      for (const pdf of result.pdfLinks || []) {
        const pdfCount = [...have, ...queue].filter(isPdfUrl).length;
        if (pdfCount >= MAX_SITE_PDFS || have.size + queue.length >= cap) break;
        if (!have.has(pdf) && !queue.includes(pdf) && !urlExcluded(pdf, opts.excluded))
          queue.push(pdf);
      }
    }
  }

  return {
    name: "",
    url: home.href,
    pages,
    queue,
    done: opts.existingUrls.length + pages.length,
    total: Math.min(
      cap,
      opts.existingUrls.length + pages.length + queue.length,
    ),
    skipped,
    finished: queue.length === 0,
    newCatalog,
    pageMeta: Object.keys(metaUpdates).length
      ? mergePageMeta(prevMeta, metaUpdates)
      : undefined,
    unchangedCount,
    changedPages: pages,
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
  const currency = detectCurrency(first.body);
  const fetchedAt = new Date().toISOString();
  const fromHtml = extractJsonLdCatalog(
    first.body,
    first.finalUrl.href,
    fetchedAt,
  );
  const shopify = await readShopifyCatalogItems(
    first.finalUrl,
    home.hostname,
    currency,
  );
  return {
    catalog: mergeCatalog(fromHtml, shopify),
    brand,
  };
}
