import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";
import { extractPage } from "@/lib/crawler";

/**
 * Extraction: Mozilla Readability (Firefox Reader View) for main content,
 * with Welcly's cheerio extractor as fallback for menus, FAQs, and Shopify shells.
 * Chosen over Crawl4AI/Trafilatura (Python workers) and Firecrawl (AGPL) so the
 * Next.js/Vercel app stays TypeScript + Apache-2.0 compatible.
 */
export function extractReadable(html: string, url: string) {
  const base = extractPage(html, url);
  let readableText = "";
  let readableTitle = "";
  try {
    const virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", () => undefined);
    const dom = new JSDOM(html, {
      url,
      pretendToBeVisual: false,
      virtualConsole,
    });
    const article = new Readability(dom.window.document).parse();
    if (article?.textContent) {
      readableText = article.textContent.replace(/\s+/g, " ").trim().slice(0, 26000);
      readableTitle = (article.title || "").replace(/\s+/g, " ").trim();
    }
  } catch {
    /* Keep cheerio output when Readability cannot parse the DOM. */
  }
  const merged = [readableText, base.text]
    .filter(Boolean)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, 32000);
  return {
    title: (readableTitle || base.title)
      .replace(/\.css-[a-z0-9_-]+\{[^}]*\}/gi, " ")
      .replace(/\.css-[a-z0-9_-]+/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160),
    siteName: base.siteName,
    text: merged.length > 40 ? merged : base.text,
    links: base.links,
  };
}
