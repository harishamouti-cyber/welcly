import {
  fetchPublicWithUrl,
  normalizeSite,
  sameSiteHost,
  selectShopPages,
} from "@/lib/crawler";

/** Configurable page cap (default 300, clamped 20..500). */
export function crawlPageCap() {
  const raw = Number(process.env.WELCLY_CRAWL_PAGE_CAP);
  if (Number.isFinite(raw) && raw > 0) return Math.max(20, Math.min(500, Math.floor(raw)));
  return 300;
}

export const CRAWL_PAGE_CAP = crawlPageCap();
export const CRAWL_BATCH_SIZE = 28;

/** True when a shop asked the crawler to skip this path. */
export function urlExcluded(href: string, patterns?: string[]) {
  if (!patterns?.length) return false;
  let path = "";
  try {
    path = decodeURIComponent(new URL(href).pathname).toLowerCase();
  } catch {
    return false;
  }
  return patterns.some((raw) => {
    const item = raw.trim().toLowerCase();
    if (item.length < 2 || item === "/") return false;
    const needle = item.startsWith("/") ? item : `/${item}`;
    return path === needle || path.startsWith(`${needle}/`) || path.includes(needle);
  });
}

const SKIP =
  /\/(cart|checkout|account|login|signin|register|wishlist|admin|cdn\/|assets\/|\.jpg|\.png|\.gif|\.webp|\.svg|\.css|\.js|\.pdf)(\?|$)/i;

/** PDFs on the shop's own site (menus, size guides, price lists) are read like pages. */
export function isPdfUrl(href: string) {
  try {
    return /\.pdf$/i.test(new URL(href).pathname);
  } catch {
    return false;
  }
}

export function scoreUrl(href: string) {
  try {
    const path = new URL(href).pathname.toLowerCase();
    if (
      /shipping|delivery|return|refund|exchange|faq|faqs|about|our-story|contact|help|hours|size-guide|sizing|size-chart|care-guide|care-instructions|warranty|guarantee/.test(
        path,
      )
    )
      return 130;
    if (/polic|terms-of-service|terms|privacy/.test(path)) return 115;
    if (/\/pages?\//.test(path)) return 100;
    if (/\/collections?\//.test(path)) return 85;
    if (/\/products?\//.test(path)) return 70;
    if (/\/(blogs?|news|journal|articles?|guides?)\//.test(path)) return 45;
    return 40;
  } catch {
    return 0;
  }
}

/** Parses <loc> and optional <lastmod> entries from an XML sitemap or sitemap index. */
export function parseSitemapXml(xml: string): {
  kind: "index" | "urlset";
  locs: string[];
  lastmodByUrl: Record<string, string>;
} {
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  const locs: string[] = [];
  const lastmodByUrl: Record<string, string> = {};
  const seen = new Set<string>();
  const decode = (raw: string) =>
    raw
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();

  // First extract paired <url>/<sitemap> blocks so <lastmod> stays bound to its exact <loc>.
  const blockRe = /<(?:url|sitemap)\b[^>]*>([\s\S]*?)<\/(?:url|sitemap)>/gi;
  for (const block of xml.matchAll(blockRe)) {
    const inner = block[1];
    const locM = inner.match(/<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/i);
    if (!locM) continue;
    const loc = decode(locM[1]);
    if (!loc || seen.has(loc)) continue;
    seen.add(loc);
    locs.push(loc);
    const modM = inner.match(/<lastmod>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/lastmod>/i);
    if (modM) {
      const lm = decode(modM[1]);
      if (lm) lastmodByUrl[loc] = lm;
    }
    if (locs.length >= 1200) break;
  }

  // Fallback for malformed or flat XML containing bare <loc> tags.
  if (!locs.length) {
    const re = /<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/gi;
    for (const match of xml.matchAll(re)) {
      const raw = decode(match[1]);
      if (!raw || seen.has(raw)) continue;
      seen.add(raw);
      locs.push(raw);
      if (locs.length >= 1200) break;
    }
  }
  return { kind: isIndex ? "index" : "urlset", locs, lastmodByUrl };
}

/** SSRF-safe XML sitemap reader with 1-level nested sitemapindex support. */
async function readSitemapSafe(
  url: URL,
  host: string,
  depth = 0,
  visited = new Set<string>(),
  lastmodOut?: Record<string, string>,
): Promise<string[]> {
  if (!sameSiteHost(url.hostname, host) || visited.has(url.href)) return [];
  visited.add(url.href);
  try {
    const res = await fetchPublicWithUrl(url, host, 0, "application/xml");
    const parsed = parseSitemapXml(res.body);
    if (parsed.kind === "urlset") {
      if (lastmodOut) {
        for (const [u, lm] of Object.entries(parsed.lastmodByUrl)) {
          try {
            const norm = normalizeSite(u).href;
            if (sameSiteHost(new URL(norm).hostname, host)) lastmodOut[norm] = lm;
          } catch {
            /* ignore malformed */
          }
        }
      }
      return parsed.locs.filter((u) => {
        try {
          return sameSiteHost(new URL(u).hostname, host);
        } catch {
          return false;
        }
      });
    }
    if (depth >= 1) return [];
    // Prioritize Shopify's pages, policies, collections, products, and blogs sitemaps.
    const children = parsed.locs
      .filter((loc) => {
        try {
          return sameSiteHost(new URL(loc).hostname, host);
        } catch {
          return false;
        }
      })
      .sort((a, b) => {
        const rank = (u: string) =>
          /page|polic/i.test(u)
            ? 4
            : /collection/i.test(u)
              ? 3
              : /product/i.test(u)
                ? 2
                : /blog/i.test(u)
                  ? 1
                  : 0;
        return rank(b) - rank(a);
      })
      .slice(0, 8);
    const nested = await Promise.all(
      children.map((loc) =>
        readSitemapSafe(new URL(loc), host, depth + 1, visited, lastmodOut),
      ),
    );
    return nested.flat();
  } catch {
    return [];
  }
}

function uniqueCap(urls: string[], cap: number) {
  const seen = new Set<string>();
  const scored = urls
    .map((u) => {
      try {
        const x = new URL(u);
        x.hash = "";
        return x.href;
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .filter((u) => isPdfUrl(u) || !SKIP.test(u))
    .map((u) => ({ u, s: scoreUrl(u) }))
    .sort((a, b) => b.s - a.s);
  const out: string[] = [];
  let pdfs = 0;
  for (const item of scored) {
    if (seen.has(item.u)) continue;
    if (isPdfUrl(item.u) && ++pdfs > 10) continue; // a few menus and guides, not whole archives
    seen.add(item.u);
    out.push(item.u);
    if (out.length >= cap) break;
  }
  return out;
}

/** Discover same-site URLs via SSRF-safe sitemaps, robots.txt, nav links, and Shopify indexes. */
export async function discoverSiteUrls(
  home: URL,
  _html: string,
  links: { href: string; text: string }[],
  excluded: string[] = [],
  lastmodOut?: Record<string, string>,
) {
  const cap = crawlPageCap();
  const host = home.hostname;
  const found: string[] = [home.href, ...selectShopPages(home, links)];
  for (const link of links) {
    try {
      const u = new URL(link.href, home);
      if (sameSiteHost(u.hostname, host) && ["http:", "https:"].includes(u.protocol)) {
        found.push(u.href);
      }
    } catch {
      /* ignore malformed href */
    }
  }

  const visitedMaps = new Set<string>();

  const robotsTask = (async () => {
    try {
      const robots = await fetchPublicWithUrl(
        new URL("/robots.txt", home.origin),
        host,
        0,
        "text/plain",
      );
      const maps = robots.body
        .split(/\n/)
        .map((l) => l.match(/^\s*sitemap:\s*(\S+)/i)?.[1])
        .filter(Boolean) as string[];
      const mapResults = await Promise.all(
        maps.slice(0, 6).map(async (map) => {
          try {
            return await readSitemapSafe(new URL(map), host, 0, visitedMaps, lastmodOut);
          } catch {
            return [];
          }
        }),
      );
      return mapResults.flat();
    } catch {
      return [];
    }
  })();

  const standardSitemapsTask = (async () => {
    const paths = [
      "/sitemap.xml",
      "/sitemap_pages_1.xml",
      "/sitemap_collections_1.xml",
      "/sitemap_products_1.xml",
      "/sitemap_blogs_1.xml",
    ];
    const results = await Promise.all(
      paths.map((p) =>
        readSitemapSafe(new URL(p, home.origin), host, 0, visitedMaps, lastmodOut),
      ),
    );
    return results.flat();
  })();

  const collectionsTask = (async () => {
    const out: string[] = [];
    for (let page = 1; page <= 2; page++) {
      try {
        const res = await fetchPublicWithUrl(
          new URL(`/collections.json?limit=250&page=${page}`, home.origin),
          host,
          0,
          "application/json",
        );
        const payload = JSON.parse(res.body) as {
          collections?: { handle?: string; updated_at?: string }[];
        };
        const list = payload.collections || [];
        if (!list.length) break;
        for (const c of list) {
          if (c.handle) {
            const href = new URL(`/collections/${c.handle}`, home.origin).href;
            out.push(href);
            if (lastmodOut && c.updated_at && !lastmodOut[href]) {
              lastmodOut[href] = c.updated_at;
            }
          }
        }
        if (list.length < 250) break;
      } catch {
        break;
      }
    }
    return out;
  })();

  const productsTask = (async () => {
    const out: string[] = [];
    for (let page = 1; page <= 4; page++) {
      try {
        const res = await fetchPublicWithUrl(
          new URL(`/products.json?limit=250&page=${page}`, home.origin),
          host,
          0,
          "application/json",
        );
        const payload = JSON.parse(res.body) as {
          products?: { handle?: string; updated_at?: string }[];
        };
        const products = payload.products || [];
        if (!products.length) break;
        for (const p of products) {
          if (p.handle) {
            const href = new URL(`/products/${p.handle}`, home.origin).href;
            out.push(href);
            if (lastmodOut && p.updated_at && !lastmodOut[href]) {
              lastmodOut[href] = p.updated_at;
            }
          }
        }
        if (products.length < 250) break;
      } catch {
        break;
      }
    }
    return out;
  })();

  const [fromRobots, fromMaps, fromCollections, fromProducts] = await Promise.all([
    robotsTask,
    standardSitemapsTask,
    collectionsTask,
    productsTask,
  ]);
  found.push(...fromRobots, ...fromMaps, ...fromCollections, ...fromProducts);

  for (const path of [
    "/policies/shipping-policy",
    "/policies/refund-policy",
    "/policies/terms-of-service",
    "/policies/privacy-policy",
    "/pages/shipping",
    "/pages/returns",
    "/pages/faq",
    "/pages/about",
    "/pages/about-us",
    "/pages/contact",
    "/pages/size-guide",
    "/pages/care",
  ]) {
    found.push(new URL(path, home.origin).href);
  }

  return uniqueCap(
    found
      .map((u) => {
        try {
          return normalizeSite(u).href;
        } catch {
          return "";
        }
      })
      .filter((u) => u && !urlExcluded(u, excluded)),
    cap,
  );
}
