# Welcly progress

Updated 9 November 2026 (full-site crawl + RAG). Read `WELCLY-MASTER-BUILD.md` first.

## Live

Production target: https://welcly.vercel.app (Vercel project `welcly`). Supabase `kxprfommvwqtnwowtcer` has migration `003_crawl_rag` (pgvector chunks + crawl progress columns).

## What changed in this pass

### Crawler choice
- **Crawlee Sitemap (`@crawlee/utils`)** for robots/sitemap discovery (Apache-2.0, TypeScript). Full CheerioCrawler + MemoryStorage was too heavy / unstable on Vercel serverless, so discovery uses Crawlee and fetches stay on Welcly’s SSRF-safe undici client.
- **Cheerio extraction** (existing Welcly pipeline). jsdom+Readability crashed on Vercel (ESM); linkedom+Readability hit runtime `bind` errors on some shop DOMs.
- **Jina Reader (`r.jina.ai`)** as a cheap hosted fallback for thin/JS shells — not AGPL.
- **Skipped** Crawl4AI / Trafilatura (Python workers), Firecrawl inside the app (AGPL), Playwright-on-Vercel (binaries). Shopify `/products.json` + `/collections.json` cover most product data without a headless browser.

### Full-site crawl
- Seed create: homepage + Shopify catalog + prioritized help/policy pages, then background ticks via `after()` → `POST /api/shops/[slug]/crawl`.
- Cap ~220 pages; progress on `shops.crawl_*` fields.
- Products keep title, type, options, price, tags, description via `productLine`.

### Accurate answers (RAG)
- Chunk pages → OpenRouter embeddings (`text-embedding-3-small`) → `page_chunks` + `match_page_chunks` (pgvector).
- Hybrid retrieve: keyword passages + vector hits.
- LLM may paraphrase but must ground in chunks; refuses when not in pages. Order-status questions still refused.

## Audit notes (local)
| Site | Pages (seed+ticks) | Sample Q&A |
|------|--------------------|------------|
| kyliecosmetics.com | ~91 | lipstick ✓ products; order status refused |
| allbirds.com | ~57 | sneakers ✓; order status refused |
| urbanstems.com | ~83 | roses ✓; order tracking refused |
| curology.com | 7 | FormulaRx ✓; contact ✓ |
| sephora.com | ~97 | lipstick-related ✓; thin policy text |

## Still before paying shops
1. Keep production deploy on latest main (Gemini deploy was previously BLOCKED).
2. Verify Resend domain for magic links.
3. Owner re-crawl UI button (API exists).
4. Billing (Week 4) — not started.
5. Stronger policy retrieval when sitemaps are product-heavy (priority scoring added).
6. True Playwright fallback only if a separate browser worker is budgeted later.
