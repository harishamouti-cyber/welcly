import { fetchShopApi } from "./crawler";
import { hasProductJsonLd, hasValidSitemap, sitemapUrlsFromRobots } from "./ai-visibility";
import { pageKind } from "./page-kinds";
import type { CatalogItem, SourcePage } from "./types";

async function readUrl(url: URL, accept: string, maxBytes = 80_000): Promise<string | null> {
  try {
    const res = await fetchShopApi(url, { timeoutMs: 4000, headers: { accept } });
    if (!res.ok) return null;
    return (await res.text()).slice(0, maxBytes);
  } catch {
    return null;
  }
}

/**
 * Fetches live public signals for AI shopping readiness on the shop's own origin:
 * robots.txt, llms.txt, sitemap.xml (or Sitemap: directive from robots.txt), and
 * Schema.org Product JSON-LD on a sample product page (when not already seen at crawl time).
 */
export async function probeAiSignals(
  origin: string,
  catalog: CatalogItem[],
  pages: SourcePage[],
): Promise<{
  robots: string | null;
  hasLlmsTxt: boolean;
  hasSitemap: boolean;
  hasProductJsonLd: boolean;
}> {
  const originHost = new URL(origin).hostname.toLowerCase();
  const alreadyStructured = catalog.some((c) => c.kind === "product" && c.structured === true);

  let sampleProductUrl: URL | null = null;
  if (!alreadyStructured) {
    const candidate =
      catalog.find((c) => c.kind === "product" && c.url)?.url ||
      pages.find((p) => !p.url.startsWith("welcly://") && pageKind(p.url, p.title) === "products")?.url;
    if (candidate) {
      try {
        const parsed = new URL(candidate, origin);
        if (
          (parsed.protocol === "https:" || parsed.protocol === "http:") &&
          parsed.hostname.toLowerCase() === originHost
        ) {
          sampleProductUrl = parsed;
        }
      } catch {
        sampleProductUrl = null;
      }
    }
  }

  const [robots, llms, productHtml] = await Promise.all([
    readUrl(new URL("/robots.txt", origin), "text/plain", 50_000),
    readUrl(new URL("/llms.txt", origin), "text/plain", 50_000),
    sampleProductUrl ? readUrl(sampleProductUrl, "text/html", 200_000) : Promise.resolve(null),
  ]);

  let hasSitemap = false;
  for (const candidate of sitemapUrlsFromRobots(robots, origin).slice(0, 2)) {
    const xml = await readUrl(new URL(candidate), "application/xml, text/xml, text/plain", 80_000);
    if (hasValidSitemap(xml)) {
      hasSitemap = true;
      break;
    }
  }

  return {
    robots,
    hasLlmsTxt: Boolean(llms && /^#\s/m.test(llms)),
    hasSitemap,
    hasProductJsonLd: alreadyStructured || hasProductJsonLd(productHtml),
  };
}
