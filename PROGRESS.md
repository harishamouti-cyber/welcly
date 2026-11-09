# Welcly progress

Updated 9 November 2026. Read `WELCLY-MASTER-BUILD.md` first, then `WELCLY-DESIGN.md` and `WELCLY-CLAUDE.md`. This file is the handoff for the next build pass.

**Other-AI handoff:** paste `WELCLY-CRAWL-HANDOFF.md` (GitHub repo + Vercel project `welcly` + crawl/eval instructions). Do not “train” on the store list — deepen per-URL crawl/retrieval, then recreate clerks after deploy.

## Live

Production is deployed from this branch at https://welcly.vercel.app (Vercel project `welcly`, team `harisalfarees-6035s-projects`). Supabase project `agenthost new2 latest` (`kxprfommvwqtnwowtcer`) was restored and the Welcly schema is applied. OpenRouter is connected with the key already stored on the older agent-host project. `WELCLY_LOCAL_MODE` is `false`. `SUPPORT_EMAIL` is `harishamouti@gmail.com`.

Checked on the live site: the homepage loads, the sample clerk answers “Do you ship to Canada?” from the shipping page, and creating the sample shop returns a real slug.

**Important after deploy (recreate clerks):** Existing clerks store a point-in-time page snapshot from when they were first created. After deploying crawl improvements, paste the store URL again on https://welcly.vercel.app to create a fresh clerk (or send an owner re-crawl `POST /api/shops` with `{ url, slug, allowed: true }`) so the shop’s catalog and policy pages are re-read.

Magic-link email uses the Supabase project’s existing Resend SMTP, which is still in Resend’s testing mode. Resend will only deliver to `harisalfarees@gmail.com` until a domain is verified at resend.com/domains and the Supabase sender address uses that domain. A sign-in link was sent to `harisalfarees@gmail.com`. Open it in the same browser. Draft clerks still work without signing in.

## Store-specific crawl and retrieval upgrades (9 November 2026)

1. **Deeper, SSRF-safe store crawl (`src/lib/crawler.ts`):**
   - Keeps DNS resolution validation (`isPublicAddress`) and IP pinning on every hop, while allowing apex-to-`www` and regional storefront host equivalence (`glossier.com` ↔ `www.glossier.com`) so bare store domains do not fail on redirect.
   - Reuses a short-lived DNS-pinned keep-alive agent per host during a crawl and uses a Shopify-compatible `User-Agent` so `/products.json` and `/collections/*/products.json` return `200 OK` instead of `429 Too Many Requests`.
   - Extracts `<accordion><template>` Q&A blocks (used by Shopify FAQ pages such as Kylie Cosmetics), `<details><summary>` pairs, and Schema.org `FAQPage` / `Product` JSON-LD while still stripping scripts, hidden nodes, and forms.
   - Filters legal boilerplate (`privacy-policy`, `cookie-policy`, `terms`, `accessibility`, `ccpa`) out of `selectInfoPages` and automatically supplements missing shipping, refund/return, FAQ, and about paths (`/policies/shipping-policy`, `/policies/refund-policy`, `/pages/faq`, `/pages/about`).
   - Enriches `productLine` with product title, `type`, `options`, `$price`, cleaned `tags` (`vegan`, `cruelty free`, `smudge resistant`, etc.), and description, while filtering out $0 free samples and `algolia-ignore` / `nosto-exclude` items.
   - Crawls best-sellers (`limit=100`), paginated `/products.json` (`limit=150`), discovered collection handles, and up to 2 top product detail pages when product links are absent from the homepage.
   - Deduplicates crawled pages by final redirected URL so soft-redirects do not duplicate the homepage or violate `unique(shop_id, url)`.
2. **Shopper-language retrieval and strict grounding (`src/lib/answers.ts`):**
   - Adds plural stemming plus expanded shopper-language aliases (`lipstick`/`lipgloss`/`balm` → `lip`, `perfume`/`scent`/`parfum` → `fragrance`, `sneakers`/`boots`/`runners` → `shoe`, `sheets`/`duvet` → `sheet`, `refund`/`exchange` → `return`, `delivery`/`postage` → `shipping`, etc.).
   - Separates conversational filler/meta words (`policy`, `sell`, `carry`, `offer`, `something`, `product`, `items`) from specific query tokens so prompts like “What is your shipping policy?”, “Can I return something?”, and “What mugs do you sell?” match stored evidence without loosening unknown-fact refusal.
   - Keeps `Question? Answer.` FAQ lines and `Product: ...` catalog lines intact, pairs short section headings with their following detail line, and boosts direct FAQ Q&A matches and product title/type matches over bare headings.
   - Explicitly refuses personal order-tracking/status queries (`"Where is my order 123?"`, `"What is my order status?"`) and keeps `validateEvidence` strictly enforcing verbatim substring presence in that shop’s stored `pages`.
3. **Owner re-crawl support (`src/app/api/shops/route.ts`, `src/lib/store.ts`):**
   - `POST /api/shops` now accepts an optional `slug` for an owned shop to re-crawl `site_url` with the same SSRF rules and replace stored pages via `replacePages`.

## Evaluation store benchmark & smoke results

- **Local verification:** `npm run typecheck`, `npm run lint`, `npm test` (8/8 unit tests), and `npm run build` all pass.
- **Kylie Cosmetics smoke (`https://kyliecosmetics.com`):**
  - Crawls 11–16 pages including `FAQs`, `Shipping Time, Tracking & FAQs`, `Refund policy`, `About the brand`, `Products` (`/products.json`), and top product detail pages (`Winter Kissed Matte Lip Kit`).
  - Ask `"do you have lipstick?"` / `"lip kit"` → returns verbatim `Product: Winter Kissed Matte Lip Kit, type Lip Kit, price $36.00...` and `Product: Plumping Matte Lip Kit, type Lip Kit, options candy k, kylie, dolce k, true brown k, price $35.00...`.
  - Ask `"do you ship to Canada?"` → returns verbatim `CANADA & Mexico / Standard – $12.00 flat rate, Free Shipping above $125` from `Shipping Time, Tracking & FAQs`.
  - Ask `"returns"` / `"can I return something?"` → returns verbatim `Do you offer returns? We are unable to offer refunds, returns, or exchanges.` from `FAQs`.
  - Ask `"where is my order 123?"` or `"do you sell blue televisions?"` → refuses with `unknown: true` and `sources: []`.
- **Multi-category regression benchmark (45 stores across Beauty, Fashion, DTC, Food, Jewelry, Wellness, Indie):**
  - **35 PASS** (policy + product/category + order-status refusal all passed): `kyliecosmetics.com`, `glossier.com`, `rarebeauty.com`, `fentybeauty.com`, `colourpop.com`, `milkmakeup.com`, `tower28beauty.com`, `saiehello.com`, `allbirds.com`, `everlane.com`, `rothys.com`, `brooklinen.com`, `awaytravel.com`, `mvmt.com`, `ruggable.com`, `nativecos.com`, `drsquatch.com`, `liquid-iv.com`, `carawayhome.com`, `materialkitchen.com`, `greatjonesgoods.com`, `drinkhint.com`, `spindrift.com`, `peets.com`, `gorjana.com`, `baublebar.com`, `golde.co`, `moonjuice.com`, `briogeohair.com`, `tentree.com`, `kotn.com`, `outerknown.com`, `taylorstitch.com`, `peachandlily.com`, `goodmolecules.com`.
  - **2 PARTIAL** (JS-hydrated shell with minimal static text on subpages): `sephora.com`, `tradecoffee.com`.
  - **8 SKIP/BLOCKED** (WAF/bot challenge, geo-redirect chain, or origin timeout): `gymshark.com`, `bombas.com`, `zara.com`, `olipop.com`, `mejuri.com`, `ouai.com`, `patternbeauty.com`, `youthtothepeople.com`.

## Status

Week 1 from section 5 of `WELCLY-MASTER-BUILD.md` is implemented. The earlier commits on `main` had already carried the app through the week 2 embed/claim/settings work and the week 3 marketing pages. This branch fixed crawl discovery, deepened product/policy extraction and retrieval, and added the visit-request toggle plus owner re-crawl API support. Week 4 (paid checkout) is not started.

## Week 1 checklist

| Item                                                                               | State                                                                                                                          |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Homepage URL field and “Create my clerk”                                           | Done                                                                                                                           |
| Fetch the public homepage and a short list of same-host pages, then store the text | Done. Links now come from the whole page, including the menu. Page titles are no longer replaced by the site name.             |
| Magic-link sign-in, with a draft the owner can claim                               | Done in code. Sending the email needs a Supabase project. Local mode keeps the draft cookie and says sign-in is not connected. |
| Dashboard preview, public link, and embed snippet                                  | Done                                                                                                                           |
| Public chat at `/a/[slug]`                                                         | Done                                                                                                                           |
| Collect a visitor email for the owner                                              | Done. Delivery needs Resend plus a notify-to address. The lead is saved either way.                                            |
| Visit request as a toggle, not a second product                                    | Done. Off until the owner turns it on in Settings. It stores an email and a preferred time. It does not confirm a booking.     |

## Already in the repo beyond the first clerk

- Supabase migration, row-level security, service-role rate limits, and a 1,000 message monthly cap
- Draft claim cookie (7 days) and magic-link callback that attaches the draft shop
- Settings: name, greeting, “I don’t know” wording, clerk color, notify-to email, visit requests
- Embed script, origin check, and `frame-ancestors` for the shop site
- Marketing pages: home, how, pricing ($24, not charged), example, privacy, terms
- Official mark and wordmark. The app serves `public/brand/`. The same official files, without unused logo directions, are also in `brand/`.
- Unit tests for crawl safety, evidence, and visit requests. Browser tests in `tests/browser/product.spec.ts`

## Environment

Copy `.env.example` to `.env.local`.

| Name                            | Required for                                      | Notes                                                                                                                            |
| ------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`           | Links, auth redirects, embed code, canonical URLs | No trailing slash. Local default is `http://localhost:3000`.                                                                     |
| `WELCLY_LOCAL_MODE`             | Local preview without Supabase                    | `true` uses ignored `.data/welcly.json`. Set `false` in production. Development also uses the file store when Supabase is unset. |
| `NEXT_PUBLIC_SUPABASE_URL`      | Auth and production data                          | Project URL.                                                                                                                     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Magic-link sign-in                                | Public anon key.                                                                                                                 |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server writes                                     | Server only. Never expose it to the browser.                                                                                     |
| `OPENROUTER_API_KEY`            | Model-selected quotes                             | Optional locally. Without it, keyword retrieval returns exact passages.                                                          |
| `OPENROUTER_MODEL`              | Model choice                                      | Default `openai/gpt-4o-mini`.                                                                                                    |
| `RESEND_API_KEY`                | Email the owner                                   | Optional. Leads are still saved and marked unconfigured.                                                                         |
| `EMAIL_FROM`                    | Resend from address                               | Verified domain, for example `Welcly <clerk@your-domain.com>`.                                                                   |
| `SUPPORT_EMAIL`                 | Privacy page contact                              | Shown only when set.                                                                                                             |

## Run and verify

```sh
npm install
npm run typecheck
npm run lint
npm test
npm run build
WELCLY_LOCAL_MODE=true npm run start -- -p 3000
npm run test:e2e
```

## Limits the next pass should not “fix” by widening scope

- Answers are exact stored quotes, not free model prose. Invented prices, hours, and policies are rejected on purpose.
- One shop per clerk. No teams, analytics suite, WhatsApp, live catalog, cart, checkout, or order tracking.
- Crawl stays on the host the owner pasted, with timeouts, a page cap, and a block on private addresses.
- Do not mix in `unused-` logo files or the generated directions image.
- Do not commit `.env.local`, service keys, `.data/`, or `.shots/`.
