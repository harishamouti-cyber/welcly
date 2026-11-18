import { Sitemap } from "@crawlee/utils";
import {
  fetchPublicWithUrl,
  normalizeSite,
  sameSiteHost,
  selectShopPages,
} from "@/lib/crawler";

export const CRAWL_PAGE_CAP = 220;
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

function scoreUrl(href: string) {
  try {
    const path = new URL(href).pathname.toLowerCase();
    if (/polic|shipping|return|refund|faq|about|contact|help|hours/.test(path))
      return 120;
    if (/\/pages?\//.test(path)) return 100;
    if (/\/collections?\//.test(path)) return 85;
    if (/\/products?\//.test(path)) return 70;
    if (/blog|news|article/.test(path)) return 20;
    return 40;
  } catch {
    return 0;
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
    .filter((u) => !SKIP.test(u))
    .map((u) => ({ u, s: scoreUrl(u) }))
    .sort((a, b) => b.s - a.s);
  const out: string[] = [];
  for (const item of scored) {
    if (seen.has(item.u)) continue;
    seen.add(item.u);
    out.push(item.u);
    if (out.length >= cap) break;
  }
  return out;
}

/** Discover same-site URLs via Crawlee Sitemap + robots + nav + Shopify indexes. */
export async function discoverSiteUrls(
  home: URL,
  _html: string,
  links: { href: string; text: string }[],
  excluded: string[] = [],
) {
  const found: string[] = [home.href, ...selectShopPages(home, links)];
  const host = home.hostname;

  try {
    const robots = await fetchPublicWithUrl(
      new URL("/robots.txt", home.origin),
      host,
      0,
      "text/html",
    );
    const maps = robots.body
      .split(/\n/)
      .map((l) => l.match(/^\s*sitemap:\s*(\S+)/i)?.[1])
      .filter(Boolean) as string[];
    for (const map of maps.slice(0, 6)) {
      try {
        const u = new URL(map);
        if (!sameSiteHost(u.hostname, host)) continue;
        const { urls } = await Sitemap.load(u.href);
        found.push(
          ...urls.filter((x) => sameSiteHost(new URL(x).hostname, host)),
        );
      } catch {
        /* Skip broken sitemap entries. */
      }
    }
  } catch {
    /* Many shops omit robots.txt. */
  }

  for (const path of [
    "/sitemap.xml",
    "/sitemap_products_1.xml",
    "/sitemap_pages_1.xml",
  ]) {
    try {
      const { urls } = await Sitemap.load(new URL(path, home.origin).href);
      found.push(
        ...urls.filter((x) => sameSiteHost(new URL(x).hostname, host)),
      );
      if (found.length > CRAWL_PAGE_CAP * 3) break;
    } catch {
      /* try next */
    }
  }

  try {
    const collections = JSON.parse(
      (
        await fetchPublicWithUrl(
          new URL("/collections.json?limit=250", home.origin),
          host,
          0,
          "application/json",
        )
      ).body,
    ) as { collections?: { handle?: string }[] };
    for (const c of collections.collections || []) {
      if (c.handle)
        found.push(new URL(`/collections/${c.handle}`, home.origin).href);
    }
  } catch {
    /* Not Shopify or blocked. */
  }

  try {
    for (let page = 1; page <= 4; page++) {
      const payload = JSON.parse(
        (
          await fetchPublicWithUrl(
            new URL(`/products.json?limit=250&page=${page}`, home.origin),
            host,
            0,
            "application/json",
          )
        ).body,
      ) as { products?: { handle?: string }[] };
      const products = payload.products || [];
      if (!products.length) break;
      for (const p of products) {
        if (p.handle)
          found.push(new URL(`/products/${p.handle}`, home.origin).href);
      }
    }
  } catch {
    /* Not Shopify or blocked. */
  }

  for (const path of [
    "/policies/shipping-policy",
    "/policies/refund-policy",
    "/pages/contact",
    "/pages/faq",
    "/pages/about",
    "/pages/shipping",
  ])
    found.push(new URL(path, home.origin).href);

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
    CRAWL_PAGE_CAP,
  );
}
