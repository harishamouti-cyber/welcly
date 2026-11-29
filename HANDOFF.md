# Welcly Handoff — 30 November 2026

## Branch & Status
- Active branch: `feat/token-router` (PR #19 open to `main`, NOT merged).
- Verified checks: `npm run typecheck && npm run lint && npm test` passing (**133/133 tests**).
- Note: `npm run build` was skipped locally because `/System/Volumes/Data` had only ~358 MiB free disk space — run `npm run build` (or let Vercel build) once disk space is freed.

## What Changed Across Phases 1–10

### Phase 1 — Configurable Token Router + Free DeepSeek Model
- `src/lib/providers.ts`: Token Router (`https://api.tokenrouter.com/v1`) runs first with `deepseek/deepseek-v4.1-flash-1017-free`, 45 s timeout, and `max_tokens: 1200` (other providers unchanged at 20 s / 700).
- Added generic configurable `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` support while keeping full backward compatibility with `TOKENROUTER_*` and `OPENROUTER_*`.
- Updated `.env.example` with placeholders only (no secrets).
- Verified 55/55 live Token Router eval calls (`sites` 98.3%, `holdout` 80.0%, 0.0% made up, 0 timeouts/fallbacks).

### Phase 2 — Deep Shop Crawling
- `src/lib/crawl/discover.ts` & `src/lib/crawler.ts`: Replaced unpinned `@crawlee/utils` sitemap fetches with an SSRF-safe, DNS-pinned XML sitemap parser (`parseSitemapXml`) that follows nested Shopify `<sitemapindex>` files (products, collections, pages, blogs) plus `robots.txt` in parallel.
- Raised default page cap to **300** (configurable via `WELCLY_CRAWL_PAGE_CAP`, clamped 20–500) and raised `seedCrawl` discovery timeout from 2.5 s to 9 s.
- `src/lib/catalog.ts` & `src/lib/crawl/runner.ts`: Added `detectCurrency()` + `formatPrice()` (preserves `£`/`€`/etc. or bare numbers when unknown), paginated `/products.json` + collection feeds up to 1,000 products, split large catalogs across multiple searchable `Products` pages, and added `detectJsHeavy()` notices for JS-rendered SPA shells.
- `src/lib/page-kinds.ts` & `src/app/dashboard/[slug]/page.tsx`: Added "What {bot} learned" card showing pages read, products found, and key pages found vs missing.
- 45-store live benchmark: **38 pass / 5 partial / 2 blocked (timeout)**, 411 pages read + 10,758 queued + 7,924 products captured.

### Phase 3 — Friendly Human Shop Assistant (Zero Emojis)
- `src/lib/answer-polish.ts`: Added varied `smallTalkReply()` (greetings, "how are you?", "thanks!", goodbyes, honest "are you a bot?") and `stripEmojis()` (including flag emojis) enforced on every reply path.
- `src/lib/answers.ts`, `src/lib/demo.ts`, `src/app/api/shops/route.ts`: Conversational 1–3 sentence phone-friendly LLM prompt, helpful 2–3 product suggestions + follow-up questions, warm human "I don't know" handoff, cross-language retrieval fallback (Spanish/French/German/Portuguese/Urdu/Arabic/Hindi), and fixed loanword false-positives (e.g. "café" staying English).

### Phase 4 — Core Product Excellence
- **Conversation memory**: `chat/route.ts` loads the last 6 turns; `resolveFollowUpQuery()` expands short follow-ups ("what about the UK?") and passes recent turns to the LLM. Raised `chat/route.ts` `maxDuration` to 60 s.
- **SSE streaming + typing indicator**: `chat/route.ts` emits immediate `status` typing event, verifies grounded output server-side, streams word chunks via `delta`, and finishes with `done`; `ChatPanel` consumes SSE progressively.
- **Misuse protection** (`src/lib/untrusted.ts`): Blocks visitor prompt-injection/system-prompt/cross-shop probes and politely steers off-topic homework/essay/coding requests back to the shop without burning LLM calls.
- **Owner Q&A citation**: `welcly://knowledge/` sources label cleanly as `"From the shop team"`.
- **Direct human handoff contact**: Optional email, phone, and WhatsApp link (`https://wa.me/...`) in Settings (stored in `setup` JSONB — no DB migration required).
- **Weekly insights, lazy widget, eval gate, monitoring**: Added weekly insights card in Studio, lazy iframe loading in `embed.js`, `npm run eval:gate`, and structured `latency_ms` logs (zero secrets/PII).

### Phase 5 — Beat Chatbase
- **Trust with proof**: Expandable inline highlighted `Source:` quotes in `ChatPanel`, automatic `Trust report` (`src/lib/trust-report.ts`) running on up to 30 shop questions + 10 unanswerables right after crawl, and source-verified Answer Audit in conversation details.
- **Never goes silent at monthly limit**: `chat/route.ts` switches to `searchOnly: true` (verified quotes + product cards + email capture, zero LLM calls) when the monthly cap is reached and alerts the owner once per month.
- **Built for selling**: Page awareness (`?page=` URL forwarding), size-chart advisor, side-by-side product comparison (`compareProductsAnswer`), Shopify `/cart/{variant_id}:1` Add to cart links, optional off-by-default proactive product-page prompt (`sessionStorage` once/visit), out-of-stock restock email capture, and PII-free sales attribution (`POST /api/shops/[slug]/events` → Studio insights).
- **Honest comparison page**: Added `/vs/chatbase` (`src/app/vs/chatbase/page.tsx`) with verified 20 Nov 2026 facts and date disclaimer.

### Phases 6, 7 & 10 — Live-Site Polish, SEO, Spec
- Replaced all hardcoded `welcly.com` snippets/API examples with `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL`.
- Unified all demo copy to match Northbank Coffee (`£12` Canada in `7 to 10 working days`, UK free over `£35`, Sunday `8am to 4pm`).
- Removed the stray `Sound off` floating toggle from marketing pages.
- Aligned Pro pricing copy (`$24/mo, coming soon`) and page cap (`up to 300 pages`).
- Updated `src/app/sitemap.ts` (including `/vs/chatbase` & `/changelog`), `src/app/layout.tsx` metadata, and added `public/llms.txt`.
- Wrote `SHOPIFY-ORDER-LOOKUP-SPEC.md` (Phase 10 spec).

## What You Need To Do Yourself
1. **Restore Supabase**: Project `agenthost new2 latest` (`kxprfommvwqtnwowtcer`) is currently **INACTIVE (paused)** — click **Restore project** in the Supabase dashboard.
2. **Free disk space** on your Mac (currently ~358 MiB free) before running `npm run build`.
3. **Set Production env vars in Vercel** (Project → Settings → Environment Variables → Production):
   - `TOKENROUTER_API_KEY` = your Token Router key *(replace every 30 days)*
   - `TOKENROUTER_MODEL` = `deepseek/deepseek-v4.1-flash-1017-free`
   - `TOKENROUTER_LIGHT_MODEL` = `deepseek/deepseek-v4.1-flash-1017-free`
   - `WELCLY_SECRET_KEY` = any long random string (32+ chars)
   - `CRON_SECRET` = any long random string (32+ chars)
   - Keep `OPENROUTER_API_KEY` as fallback, and set `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL` to your live domain.
4. **Resend domain verification** (so real owners can receive magic links, not just your Gmail) and **custom domain setup** (step-by-step guides provided in chat).
5. **Approve git commit, push to `feat/token-router`, and merge PR #19 → `main`** (and confirm Vercel Production deploys from `main`).
