# Welcly review — 14 November 2026

A code review of this folder against `WELCLY-MASTER-BUILD.md` and `PROGRESS.md`.

## Fixed in this pass

| # | Problem | Where | Fix |
|---|---------|-------|-----|
| 1 | "Can I order 2 mugs?" and "a 2-person tent" were refused as order-tracking / hand-off questions | `src/lib/answers.ts` | Narrowed the hand-off and order patterns; real tracking ("where is my order", "order #4512") still refuses |
| 2 | If OpenRouter was down, slow or out of credit, every answer became "I don't know" | `src/lib/answers.ts` | Falls back to the exact keyword quotes, which are already verified stored text. A model "unknown" still declines |
| 3 | Re-crawl deleted all pages first; if the insert then failed the clerk had nothing to answer from | `src/lib/store.ts` | Upsert new pages first, then delete only pages no longer found |
| 4 | Embed blocked when the shop is saved as `www.shop.com` but embedded on `shop.com` (or the reverse) | `src/lib/origins.ts` (new), `src/app/api/embed/[slug]/route.ts`, `src/proxy.ts` | Both forms of the shop's domain are allowed for the widget and `frame-ancestors` |
| 5 | Crawl had no overall time budget; slow stores could run past Vercel's 60s limit and fail | `src/lib/crawler.ts` | 50s budget shared by every request, catalog and product fetches |
| 6 | Every Shopify price was shown as `$`, so a £24 product read "$24" | `src/lib/crawler.ts` | Currency read from the store's own page; unknown currency shows a bare number |
| 7 | `/a` with no slug did a pointless database lookup | `src/proxy.ts` | Guarded |

New unit tests for 1, 2, 4 and 6 are in `tests/clerk.test.ts`.

**Run before deploying:** `npm run typecheck && npm run lint && npm test && npm run build`.
After deploy, re-create or re-crawl existing clerks so prices pick up the currency fix.

## Not code: do these yourself

- **Resend is in testing mode.** Magic links and lead emails only reach `harisalfarees@gmail.com`. Verify a domain at resend.com/domains, then set `EMAIL_FROM` and the Supabase SMTP sender to that domain. Until then, no real owner can sign in.
- **Branch.** Production runs from `cursor/week-1-clerk-2ca1`. Merge it into `main` so Vercel's production branch and the code agree.
- **Preview deployments.** `sameOrigin()` compares with `NEXT_PUBLIC_APP_URL`, so every form fails on Vercel preview URLs. Use production or set the env per preview.
