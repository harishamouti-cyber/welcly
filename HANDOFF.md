# Welcly Handoff — 30 November 2026

## Live Production Status
- **Production URL**: `https://welcly.vercel.app` (deployed from `main`, commit `2c77b16`, PR #19 merged).
- **Supabase**: `agenthost new2 latest` (`kxprfommvwqtnwowtcer`, `eu-west-1`) is `ACTIVE_HEALTHY`, all tables intact with RLS enabled.
- **Vercel Production env vars**: `TOKENROUTER_API_KEY`, `TOKENROUTER_MODEL`, `TOKENROUTER_LIGHT_MODEL`, `WELCLY_SECRET_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, and Supabase vars are all configured.

## New Branch Ready for Review: `feat/world-class-upgrade`
Built on top of `main` (skipping Resend, Paddle, and Lemon Squeezy per owner request). Verified with `npm run typecheck && npm run lint && npm test` (**138/138 tests passing**) and `eval -- sites` (**100.0% accuracy / 0.0% made up**).

### What Changed on `feat/world-class-upgrade`
1. **Shopper Widget & Storefront Craft**:
   - `src/lib/contrast.ts`: Exact WCAG 2.1 contrast calculation (`contrastInk`, `contrastRatio`) guaranteeing readable Ink (`#121733`) or White (`#FFFFFF`) text for any merchant brand color across launcher, avatar, send button, and user bubbles.
   - `src/app/embed.js/route.ts` & `src/app/api/embed/[slug]/route.ts`: Edge CDN caching (`s-maxage=3600, stale-while-revalidate=86400`), compact (< 6 KB) Shadow DOM embed, full-width mobile bottom sheet (`@media (max-width: 640px)`) with `env(safe-area-inset-bottom)`, SPA URL change forwarding (`popstate`/`hashchange`), optional proactive prompt on both `/products/` and `/cart`, and **in-page Shopify AJAX `/cart/add.js`** bridge via `postMessage` (adds to cart without navigating away from the store, falling back to `/cart/{variantId}:1` when needed).
   - `src/components/catalog-cards.tsx` & `src/components/chat-panel.tsx`: Stock status badge (`In stock` / `Sold out`), inline `Adding...` -> `Added to cart` state, refined 3-dot CSS typing pulse (`prefers-reduced-motion` safe), adaptive `Light` / `Dark` / `Auto` widget themes, `Esc`-to-close in iframe, and immediate tactile confirmation on Helpful / Not helpful feedback buttons.
2. **Studio Dashboard & Live Split-Screen Preview**:
   - `src/components/settings-form.tsx` & `src/app/api/shops/[slug]/settings/route.ts`: Live-updating side-by-side widget preview (reflects bot name, greeting, brand color + WCAG contrast ratio, Light/Dark/Auto theme, starter questions, and launcher + proactive nudge bubble in real time) plus GDPR retention selector (`0` / `30` / `90` / `365` days).
   - `src/components/dashboard-shell.tsx` & `src/app/dashboard/[slug]/page.tsx`: Unread count badges in Studio sidebar (`Conversations`, `Leads`), inline SVG 7-day conversation sparkline, Grounded resolution rate KPI, and Sales from chat attribution card.
3. **Split-Pane Conversations Inbox & Full Transcript Handoff**:
   - `src/components/conversations-inbox.tsx` & `src/app/dashboard/[slug]/conversations/page.tsx`: Filter pills (`All`, `Needs reply`, `With email`), instant search, split-pane thread preview with handoff transcript viewer, link to full Source-Verified Answer Audit, and inline "Teach Mae" knowledge form.
   - `src/app/api/shops/[slug]/leads/route.ts` & `src/lib/notify.ts`: Automatically attaches the shopper's current `page_url` and last 6 conversation turns (`transcript`) to leads, owner notifications, and `lead.created` webhooks (with server-side shop ownership check).
4. **Shopify OAuth Order Lookup & Real-Time Webhooks**:
   - `src/lib/shopify-oauth.ts`, `src/app/api/shops/[slug]/shopify/connect/route.ts`, `src/app/api/shops/[slug]/shopify/callback/route.ts`: Full one-click Shopify OAuth (`read_orders,read_products`) with signed state cookie, constant-time HMAC verification, encrypted token storage, and automatic webhook registration.
   - `src/app/api/webhooks/shopify/route.ts`: Constant-time `X-Shopify-Hmac-Sha256` verified webhook handler updating catalog prices/stock on `products/create`, `products/update`, `products/delete`, and revoking tokens on `app/uninstalled`.
   - Updated `src/components/order-lookup-panel.tsx`, `src/app/dashboard/[slug]/settings/page.tsx`, `src/lib/store.ts`, and `.env.example`.
5. **PLG Free Tool, Competitor Pages, GDPR Controls & Health Probe**:
   - `src/app/grader/page.tsx`, `src/components/grader-tool.tsx`, `src/app/api/grader/route.ts`: Free **Store Chatbot Trust Grader** (`/grader`) running live policy/catalog readiness + zero-hallucination Trust check (plus instant Northbank Coffee sample mode).
   - `src/app/vs/tidio/page.tsx`, `src/app/vs/gorgias/page.tsx`, and balanced 3-column `.ptable.vs-table` layout across all `/vs/*` pages, wired into `src/app/sitemap.ts`, `src/components/site-footer.tsx`, and `public/llms.txt`.
   - `src/app/api/shops/[slug]/privacy/route.ts`, `src/components/privacy-panel.tsx`, and daily cron retention purge in `src/app/api/cron/catalog/route.ts`: Portable JSON data export and GDPR visitor erasure by email.
   - `src/app/api/health/route.ts`: Live Supabase DB readiness + latency probe (`database_ok`, `database_latency_ms`, `shopify_oauth`, `providers`; zero secrets).

## Remaining Later (Skipped for Now by Owner)
- Resend domain verification (`RESEND_API_KEY`, `EMAIL_FROM`) for outbound magic links and lead emails.
- Billing activation (`BILLING_PROVIDER` + Lemon Squeezy / Polar / Paddle keys) for Pro checkout.
- Custom domain (`welcly.com`) & optional Shopify Partner App credentials (`SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, `SHOPIFY_WEBHOOK_SECRET`).
