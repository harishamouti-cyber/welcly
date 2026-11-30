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

## Latest Branch Ready to Ship: `feat/moat-and-speed`
Built on top of `main` (`8ff456b`, PR #20 merged). Verified with `npm run typecheck && npm run lint && npm test` (**142/142 tests passing**), `eval -- sites` (**100.0% accuracy / 0.0% made up**), and `eval -- holdout` (**0.0% made up**).

### What Changed on `feat/moat-and-speed`
1. **Faster Chat Pipeline & Typo-Tolerant Retrieval**:
   - `src/app/api/shops/[slug]/chat/route.ts`: Parallelized rate-limit checks, `getPages`, `consumeMessage`, and conversation history reads; made `touchConversation` non-blocking to trim 400–800ms per turn in production.
   - `src/lib/answers.ts`: Added unambiguous 1-edit Damerau-Levenshtein typo recovery (`isOneTypoAway` + `snapTypoToVocab`) for 5+ character shop terms (`"Canda"` -> `"Canada"`, `"espreso"` -> `"espresso"`) while keeping 0.0% made up on unanswerables.
2. **Guided Selling & WooCommerce Store API Adapter**:
   - `src/lib/catalog.ts` & `src/lib/answers.ts`: Added `guidedSellingReply()` generating dynamic budget quick-reply chips (`Under £15`, `Under £30`, `Cheaper options`, `Show more`) from the shop's real price distribution.
   - `src/lib/catalog.ts` & `src/lib/crawl/runner.ts`: Added `parseWooProductsJson()` and automatic SSRF-safe WooCommerce Store API (`/wp-json/wc/store/v1/products?per_page=100`) pagination fallback for non-Shopify stores.
3. **Bulk CSV / Q&A Importer & Eval Regression Exporter**:
   - `src/lib/qa-import.ts`, `src/app/api/shops/[slug]/knowledge/import/route.ts`, `src/components/knowledge-import.tsx`: One-click CSV (`question,answer`) and `Q:/A:` importer ("Switch from Chatbase, Tidio, or Gorgias") in Studio Knowledge.
   - `src/app/api/shops/[slug]/eval-export/route.ts` & `src/app/dashboard/[slug]/tests/page.tsx`: Downloadable JSON eval regression dataset with automatic email/phone PII redaction.
4. **Shopify App Extension, GDPR DPA, Intercom Fin Comparison & DB Keep-Alive**:
   - `integrations/shopify/shopify.app.toml`: Updated scopes to `read_orders,read_products`, callback URI, and real-time webhook subscriptions (`products/create`, `products/update`, `products/delete`, `app/uninstalled`).
   - `src/app/dpa/page.tsx`: Plain-English GDPR Data Processing Agreement page linked from footer, sitemap, and `llms.txt`.
   - `src/app/vs/intercom-fin/page.tsx`: Honest comparison page vs Intercom Fin.
   - `src/app/api/cron/keepalive/route.ts`: `CRON_SECRET`-protected lightweight Supabase keep-alive ping.

## Latest Branch Ready to Ship: `feat/speed-ux-reliability`
Built on top of `main` (`7fd2726`, PR #21 merged). Verified with `npm run typecheck && npm run lint && npm test` (**145/145 tests passing**), `eval -- sites` (**100.0% accuracy / 0.0% made up**), and `eval -- holdout` (**86.7% accuracy / 0.0% made up**, up from 80.0%).

### What Changed on `feat/speed-ux-reliability`
1. **Latency, Region Pinning, Security Headers & Ops Alerting**:
   - `vercel.json`: Pinned Vercel Serverless Functions to `dub1` (Dublin, Ireland — adjacent to Supabase `eu-west-1`) to eliminate the ~412ms cross-Atlantic DB roundtrip.
   - `src/app/api/shops/[slug]/chat/route.ts`: Moved SSE `saveConversationMessages`, `touchConversation`, and `dispatchShopEvent` into Next.js `after()` so visitors receive streamed words immediately without waiting on DB writes.
   - `src/proxy.ts`: Added a 30-second hot-instance `frame-ancestors` CSP cache to avoid a DB read on every `/a/[slug]` iframe load.
   - `next.config.ts`: Added `Strict-Transport-Security` header alongside existing `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`.
   - `src/lib/log.ts` & `src/lib/providers.ts`: Added throttled Slack/Discord operational alerts (`OPS_ALERT_WEBHOOK_URL`) when all configured LLM providers fail.
2. **Shopper Chat Persistence & Return/Exchange Self-Service**:
   - `src/components/chat-panel.tsx`: Persists `{ messages, conversationId }` per shop in `sessionStorage` (12h TTL, cleared on Reset) so shoppers never lose chat history when navigating between product pages and cart.
   - `src/lib/answers.ts`, `src/lib/types.ts`, `src/components/chat-panel.tsx`: Added `isReturnActionRequest()` + structured inline `"Start a return or exchange"` form (Order #, Email, Reason -> submits as handoff with policy citation + full transcript) without hijacking general return-policy questions.
3. **Merchant Activation, Embed Simulator, Grader Prefill & API Docs**:
   - `src/app/dashboard/page.tsx`: Upgraded multi-shop overview cards with live status pill, monthly usage meter bar, leads count, unanswered count, and product count.
   - `src/components/embed-install.tsx`: Added Webflow and WordPress/WooCommerce tabs, WCAG contrast ink, and a Desktop / Mobile Sheet viewport toggle on the Storefront Preview Simulator.
   - `src/components/grader-tool.tsx` & `src/components/create-mae.tsx`: Wired 1-click `/grader` -> `/?url=...` prefill on the homepage hero.
   - `src/app/docs/api/page.tsx`: Public Developer API & Signed Webhooks reference (`/docs/api`) linked from footer, sitemap, and `llms.txt`.
4. **General Prose-Price & Synonym Retrieval Upgrades**:
   - `src/lib/answers.ts`: Added general ecommerce synonyms (`cheapest`/`affordable` -> `cost`, `notice`/`ahead` -> `advance`, `guarantee` -> `warranty`, `sunlight` -> `sun`, `fresh`/`last` -> `care`) plus a prose currency-price boost (`+0.14`) — raising `holdout` fallback accuracy from 80.0% to 86.7% with 0.0% made up.


## Latest Branch Ready to Ship: `feat/visual-craft-p0-fixes`
Built on top of `main` (`09c0fb2`, PR #22 merged). Fixed all 9 P0/P1/P2 visual and UX defects caught by live desktop (`1440x900`) and mobile (`390x844`) browser inspection. Verified with `npm run typecheck && npm run lint && npm test` (**145/145 tests passing**), `eval -- sites` (**100.0% accuracy / 0.0% made up**), and full desktop + mobile browser re-verification (zero console errors, zero clipped headings, zero horizontal overflow).

### What Changed on `feat/visual-craft-p0-fixes`
1. **Eliminated GSAP Split-Text Clipping & Runtime Crash**:
   - `src/components/marketing-motion.tsx`: Replaced `SplitText` line-mask clipping (`mask: "lines"`, `autoSplit: true`) with non-clipping `fromTo` reveals (`immediateRender: false`), preventing clipped `g`/`p` descenders, invisible headings on mobile/inner routes, and `Cannot read properties of undefined (reading 'end')`. Scoped smart header auto-hide to desktop only.
2. **Mobile-First Comparison Cards & Copyable API Docs**:
   - `src/app/vs/{chatbase,tidio,gorgias,intercom-fin}/page.tsx` & `src/app/globals.css`: Added `data-label` attributes and transformed `.ptable.vs-table` into clean bordered stacked cards on viewports `<= 720px` with zero horizontal overflow; scaled `.plan h2` card headings cleanly.
   - `src/components/api-code-block.tsx`, `src/app/docs/api/page.tsx`, `src/app/globals.css`: Added dark-themed scrollable code blocks with 1-click Copy buttons, realistic `200 OK` JSON response examples (`/api/v1/chat`, `/api/v1/leads`, `/api/v1/usage`), Node.js HMAC verification snippet, HTTP Status & error codes table, and clean non-breaking inline `<code>` pills.
3. **Centered Desktop Inner Pages, Pricing, Login & Mobile Nav Drawer**:
   - `src/app/home.css`, `src/app/edition.css`, `src/app/globals.css`, `src/app/pricing/page.tsx`, `src/components/site-header.tsx`: Aligned `.page-hero` and `.band.is-tight` across all 10 inner routes to a centered `1040px` column on `1440px` desktop with full-bleed band backgrounds and subtle section dividers; fixed `.page-hero h1` `line-height` (`1.06`) and Enamel accent link affordance on `/pricing`; fixed legacy `edition.css` overrides on `/login` so desktop is symmetrically centered (`x=200..1240`) and mobile has zero right-edge overflow; upgraded the mobile menu drawer to start cleanly at the top with `Store grader` included.
4. **Live Example Artwork, Source Auto-Scroll & Store Grader Proof**:
   - `public/demo/house-espresso.svg`, `public/demo/enamel-mug.svg`, `src/lib/demo.ts`: Added bespoke Porcelain/Ink/Enamel/Brass SVG product illustrations so demo cards never show blank grey placeholders.
   - `src/components/live-demo.tsx`, `src/app/example/page.tsx`, `src/components/chat-panel.tsx`: Removed self-referential `"Open the full example"` link on `/example` via `hideFullLink` and added smooth `scrollIntoView` when expanding `<details className="citation-detail">` so source quotes are never clipped behind the composer.
   - `src/lib/types.ts`, `src/lib/trust-report.ts`, `src/components/grader-tool.tsx`: Returned up to 4 cleanly trimmed verification samples from `runTrustCheck` and rendered Policy Coverage pills (`Found` / `Missing`) plus an expandable **verified check samples** section on `/grader`.


## Latest Branch Ready to Ship: `feat/exact-product-images`
Built on top of `main` (`8a21f03`, PR #23 merged). Ensures that whenever a customer asks *"which product is this?"*, asks about a specific product, or receives product recommendations, Welcly returns the **exact matching product(s)** with their **real store image** (never a dummy picture, placeholder box, or mismatched item). Verified with `npm run typecheck && npm run lint && npm test` (**153/153 tests passing**) and `eval -- sites` (**100.0% accuracy / 0.0% made up**).

### What Changed on `feat/exact-product-images`
1. **Authentic Product Image Extraction & Non-Destructive Merging**:
   - `src/lib/catalog.ts` & `src/lib/shopify-oauth.ts`: Added `resolveProductImage()` (resolves relative/protocol-relative store URLs and rejects dummy/placeholder/spacer/data-URI/SVG logo URLs), upgraded Shopify (`featured_image`, `image`, `images`, variant `featured_image`), JSON-LD (`ImageObject[]`, `contentUrl`, `ProductGroup.hasVariant[]`, plus same-page HTML fallback), and OpenGraph/HTML (`og:image:secure_url`, `twitter:image`, `itemprop="image"`, lazy `data-src`/`srcset` product gallery) image extraction.
   - Upgraded `mergeCatalog()` and `applyShopifyProductWebhook()` to canonicalize trailing slashes/query params and never overwrite a real stored `image`, `price`, `variant_id`, or `available` flag with `null`.
2. **Exact Product Matching & Reply-Synchronized Cards**:
   - `src/lib/catalog.ts`: Upgraded `matchCatalogItems()` with exact full-title and URL-handle detection plus whole-word stemmed matching (eliminating false substring hits and variant collisions), and added `findMentionedCatalogItems()` to extract exact product titles in mention order.
   - `src/lib/answers.ts`: Added a direct *"Which product is this?"* handler anchored to `pageUrl`, synchronized `withCards()` to lock onto exact products named/recommended in `answer.content`, fixed `Similar` chip ranking, and added `"about"` to retrieval stopwords so *"Tell me about <product>"* always matches.
3. **Zero Dummy Image Placeholders in UI**:
   - `src/components/catalog-cards.tsx` & `src/app/globals.css`: Added `alt={card.title}`, `decoding="async"`, `referrerPolicy="no-referrer"` (preventing CDN hotlink blocks), and `onError` detection. Removed the dummy letter-box fallback completely: when a store publishes no photo (or an image fails to load), the card renders cleanly without any fake/placeholder media box.
4. **Tests**:
   - `tests/exact-product-cards.test.ts`: Added 8 focused unit tests covering real image extraction, placeholder rejection, non-destructive merge, exact product matching, `"Which product is this?"`, and LLM recommendation card synchronization.


## Latest Branch Ready to Ship: `feat/founder-growth-engine`
Built on top of `main` (`9054abb`, PR #24 merged). Delivers the full revenue, retention, Shopify App Store readiness, and expansion pricing upgrades (skipping custom domain until the very end per owner request). Verified with `npm run typecheck && npm run lint && npm test` (**157/157 tests passing**) and `eval -- sites` (**100.0% accuracy / 0.0% made up**).

### What Changed on `feat/founder-growth-engine`
1. **Real Dollar Revenue Attribution Engine**:
   - `src/lib/revenue.ts`, `src/lib/types.ts`, `src/components/catalog-cards.tsx`, `src/app/api/shops/[slug]/events/route.ts`: Tracks exact product cart values (`sales_cart_value_cents`), PII-free 48-hour carted product IDs, and deduplicated completed Shopify orders (`sales_orders`, `sales_revenue_cents`).
   - `src/app/dashboard/[slug]/page.tsx` & `src/app/api/cron/report/route.ts`: Surfaces **Attributed revenue / Chat cart value** prominently in Studio Insights and the Monday weekly digest email.
2. **Closed-Loop Merchant Inbox ("Reply + Teach & Resolve in 1 Click")**:
   - `src/app/api/shops/[slug]/conversations/[id]/reply/route.ts` & `src/components/conversations-inbox.tsx`: Lets owners reply directly to a shopper's `handoff_email` (via Resend when configured, with automatic pre-filled `mailto:` fallback when unconfigured), save the Q&A straight into grounded knowledge, and mark `needs_reply = false` in a single click.
3. **Shopify App Store Review Readiness**:
   - `src/app/api/webhooks/shopify/route.ts`, `src/lib/shopify-oauth.ts`, `integrations/shopify/shopify.app.toml`: Added constant-time HMAC-verified handlers for all 3 mandatory GDPR compliance webhooks (`customers/data_request`, `customers/redact`, `shop/redact`) plus `orders/create` revenue attribution.
   - `src/lib/billing.ts`: Added `createShopifySubscriptionUrl()` (`appSubscriptionCreate` GraphQL Billing API adapter) for Shopify App Store billing compliance.
4. **Expansion Pricing Tiers & Viral Referral Loop**:
   - `src/lib/plans.ts`, `src/lib/types.ts`, `src/app/pricing/page.tsx`, `src/app/home.css`: Added **Growth (\$79/mo: 10 chatbots, 5,000 messages)** and **Scale (\$199/mo: 25 chatbots, 20,000 messages)** tiers alongside Draft (\$0) and Pro (\$24/mo).
   - `src/components/chat-panel.tsx`: Upgraded the Draft widget's `"Welcomed by Welcly"` badge to link to `/grader?ref=<slug>` for zero-CAC viral acquisition.
5. **Conversational E-Commerce Synonyms, Health Visibility & Keepalive Cron**:
   - `src/lib/answers.ts`: Added everyday shopper synonyms (`parcel`/`package`, `promo`/`coupon`/`voucher`, `wash`/`washable`/`laundry`, `fabric`/`material`, `damaged`/`defective`/`faulty`).
   - `src/app/api/health/route.ts` & `vercel.json`: Exposed `shopify_gdpr_webhooks`, `plans`, and `keepalive` readiness flags and scheduled `/api/cron/keepalive` every 6 hours.
6. **Tests**:
   - `tests/founder-growth-engine.test.ts`: Added 4 unit test suites covering 48h revenue attribution & deduplication, 4-tier plan limits, Shopify Billing API GraphQL payload, and GDPR webhook / keepalive config.


## Latest Branch Ready to Ship: `feat/awwwards-design-overhaul`
Built on top of `main` (`d3be456`, PR #25 merged). Completed the Version 4 Awwwards + Three.js 3D + GSAP 3.15 overhaul and fixed all broken padding, alignment, and vertical blank voids across the entire site. Verified with `npm run typecheck && npm run lint && npm test` (**157/157 tests passing**), `eval -- sites` (**100.0% accuracy / 0.0% made up**), `next build --webpack` (**44/44 routes compiled**), **2 full desktop (`1440x900`) & mobile (`390x844`) browser visual QA passes**, and reduced-motion Playwright Chrome verification (0 console/page errors, 0 horizontal overflow, WebGL 3D rendered crisply, static 1-frame reduced motion).

### What Changed on `feat/awwwards-design-overhaul`
1. **Interactive Three.js 3D Storefront Centerpiece (`src/components/home/hero-3d-scene.tsx`)**:
   - Built a physically-based (`RoomEnvironment` studio IBL, `ACESFilmicToneMapping`, `MeshPhysicalMaterial` clearcoat lacquer chassis `#121733`, machined brushed brass bezel `#E3B341`, crisp high-DPI `CanvasTexture` verified answer card + engraved cobalt enamel back plate) hero sculpture with **3 orbiting frosted glass/porcelain source plaques**, **2 orbital brass rings**, and **72 instanced micro-shards** in 1 draw call.
   - Pointer parallax, click-drag spin (`touch-action: pan-y`), and scroll-coupled yaw driven on GSAP's shared `gsap.ticker`, paused via `IntersectionObserver` & `visibilitychange`, full WebGL resource disposal on unmount, clean architectural CSS fallback when WebGL is unavailable, and single crisp static render under `prefers-reduced-motion: reduce`.
2. **Asymmetric 12-Col Split Hero & AI-Slop Removal (`WELCLY-DESIGN.md`, `product-hero.tsx`, `statement.tsx`, `page.tsx`, `example/page.tsx`)**:
   - Framed the headline, subcopy, URL input + Grader action, and live 3D sculpture into a tight 12-column split hero above the 3-column proof strip inside the `1440x900` initial fold.
   - Removed pill eyebrows above H1, tracked ALL-CAPS section kickers, middle-dot meta strings, and sanitized `localhost:3109` out of `/docs/api` and homepage REST/embed code snippets (`dev-tabs.tsx`, `playground.tsx`).
3. **Upgraded GSAP 3.15 + Lenis 1.3 Choreography (`marketing-motion.tsx`, `home-motion.tsx`, `answer-path.tsx`, `playground.tsx`)**:
   - Shared single clock: `Lenis` driven on `gsap.ticker` with `gsap.ticker.lagSmoothing(0)`.
   - Enabled descender-safe `SplitText` masked line reveals on `[data-split]` hero headlines (setting `text-wrap: normal !important` on `[data-split]` and waiting for `document.fonts.ready`).
   - Added `ScrambleTextPlugin` metric decoding (`[data-scramble]`), variable-font `Archivo` width/weight modulation on `.footer-word`, clip-path reveal on `.shots-frame`, desktop-only additive cursor ring (native cursor always visible), flush FLIP active pills in `Playground`, and immediate-entry `IntersectionObserver` reveals for `AnswerPath` & bands without ScrollTrigger conflicts or manual `mm.revert()` bugs.
4. **Sitewide Padding, Alignment & Dead-Void Fixes (`src/app/home.css`)**:
   - Eliminated `min-height: 100svh` and bloated `128px`/`192px` vertical voids across all homepage bands, `Statement`, `Closing`, and `.site-footer`.
   - Aligned homepage bands/header/footer cleanly to `1240px`, promoted 4 pricing cards (`Draft $0`, `Pro $24`, `Growth $79`, `Scale $199`) to a 4-column desktop grid, gave giant `.footer-word` descender clearance (`line-height: 1.04; margin: 20px 0 28px`), and unified all inner pages (`/pricing`, `/example`, `/grader`, `/vs/*`, `/docs/api`, `/login`, `/about`, `/how`, `/dpa`, `/privacy`, `/terms`) to a consistent `1080px` left/right editorial grid (`x=180` on `1440px`).
