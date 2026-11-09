import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { extractPage } from "@/lib/crawler";

/**
 * Extraction: Mozilla Readability for main content, with Welcly's cheerio
 * extractor as fallback for menus/FAQs/Shopify shells.
 *
 * Uses linkedom (not jsdom) so the Vercel Node runtime does not hit the
 * html-encoding-sniffer / @exodus/bytes ESM require() crash.
 *
 * Chosen over Crawl4AI/Trafilatura (Python workers) and Firecrawl (AGPL).
 */
export function extractReadable(html: string, url: string) {
  const base = extractPage(html, url);
  let readableText = "";
  let readableTitle = "";
  try {
    const { document } = parseHTML(html);
    const baseEl = document.createElement("base");
    baseEl.setAttribute("href", url);
    document.head?.appendChild(baseEl);
    const article = new Readability(document as unknown as Document).parse();
    if (article?.textContent) {
      readableText = article.textContent
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 26000);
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
