import { extractPage } from "@/lib/crawler";

/**
 * Page extraction for Welcly.
 *
 * We evaluated:
 * - Crawlee + Readability/linkedom (preferred stack) — Readability+linkedom hit
 *   runtime `bind` errors on Vercel with some shop DOMs.
 * - jsdom + Readability — ESM crash via html-encoding-sniffer on Vercel.
 * - Crawl4AI / Trafilatura — Python workers, not a fit inside this Next app.
 * - Firecrawl — AGPL, not vendored into the app.
 *
 * Extraction therefore uses Welcly's SSRF-safe cheerio pipeline (menus, FAQs,
 * JSON-LD, Shopify product lines). Crawlee still powers sitemap discovery.
 */
export function extractReadable(html: string, url: string) {
  const base = extractPage(html, url);
  return {
    title: base.title
      .replace(/\.css-[a-z0-9_-]+\{[^}]*\}/gi, " ")
      .replace(/\.css-[a-z0-9_-]+/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160),
    siteName: base.siteName,
    text: base.text,
    links: base.links,
  };
}
