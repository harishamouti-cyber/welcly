# Welcly

A no-code AI chatbot builder for shops. Paste a public site, and Welcly creates a chatbot named Mae that answers only from those pages. Next.js App Router, TypeScript, Tailwind, Supabase, OpenRouter (optional Azure OpenAI), GSAP and Lenis.

Each shop is its own tenant: crawled chunks, embeddings, settings, leads, and bookings are scoped by `shop_id`. Supabase row-level security lets an owner read only their rows. The server writes with the service role and always filters by shop. Draft chatbots allow 200 messages a month; Pro allows 1,000. Each shop has its own embed script.

## Run locally

Node 22.13 or newer. `npm install`, copy `.env.example` to `.env.local`, then `npm run dev`. Open http://localhost:3000. The explicit local mode stores data in ignored `.data/` files and never pretends to send a magic link or owner email. A fictional Stillroom shop is bundled for the example flow.

## Build checkpoints

1. Foundation: official assets, stack, design tokens and shell.
2. Clerk engine: bounded public crawl, exact source evidence, isolated storage, rate limits, Supabase migration.
3. Product: create, preview, public chat, embed, leads, settings and magic-link claim.
4. Marketing and verification: complete public pages, motion, metadata, browser and security tests.

Production setup and validation results are recorded as the corresponding slices are completed. Read WELCLY-MASTER-BUILD.md first, then WELCLY-DESIGN.md and WELCLY-CLAUDE.md.

## Production setup

1. Create a Supabase project and run `supabase/migrations/001_welcly.sql`, then `supabase/migrations/002_visit_requests.sql`. `001` creates the five product tables plus a private rate-limit table, enables row-level security, and restricts write functions to the service role. `002` adds the visit-request toggle and lead kind. It is safe to run on a database created from an older `001`. A fresh `001` already includes those columns, and `002` skips them.
2. Add the Supabase URL, anonymous key, and service-role key to your hosting environment. Keep the service-role key server-only. Add `https://YOUR_APP/auth/callback` and the local callback to Supabase Auth's redirect allowlist. Use the standard magic-link email template; the SSR client uses PKCE. Test the email in the same browser that created the draft.
3. Set `NEXT_PUBLIC_APP_URL` to your real HTTPS origin and `WELCLY_LOCAL_MODE=false`. This also controls sign-in redirects, canonical links, sitemap, public links, and embed code. The JSON store is only for a single local process and must not be used on Vercel.
4. Set `OPENROUTER_API_KEY` and optionally `OPENROUTER_MODEL` / `OPENROUTER_LIGHT_MODEL`. Or set `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, and `AZURE_OPENAI_DEPLOYMENT` (plus optional `AZURE_OPENAI_DEPLOYMENT_LIGHT` and `AZURE_OPENAI_EMBED_DEPLOYMENT`). Azure is tried first; OpenRouter is the fallback. Answers stay grounded in the selected shop’s stored text. Without either provider, keyword retrieval returns source passages.
5. Run migrations through `supabase/migrations/007_chatbot_builder.sql` (bookings, lead phone, hours, last synced). Set `CRON_SECRET` so Vercel can call the daily catalog resync and the Monday owner report.
6. Set `RESEND_API_KEY` and a verified `EMAIL_FROM` address. Claim your shop and enter its notification address in Settings. Leads and booking requests are saved before notification delivery.
7. Add `SUPPORT_EMAIL` and complete the operator identity, retention policy, and legal review in the privacy and terms pages before public registration. These pages are transparent early-access starter documents.
8. Import the repository into Vercel as a Next.js project. Use `npm run build` and a supported Node 22+ runtime.

Never commit `.env.local`, service keys, visitor data, `.data`, or browser traces. The sample shop is fictional. Its initial conversations use exact bundled text; its chat form calls the same backend as real shops. Sample visitor emails do not go to a real merchant.

## Boundaries

- Crawl: homepage, information pages, up to four collection pages, and up to four product pages linked from the homepage. When the site publishes a public product list, Welcly also saves up to 40 product names with type and price. Links are taken from the whole page, including navigation. If the homepage has none of those links, Welcly tries a short list of common public paths. Each page is at most 1 MB, with a 7-second HTTP timeout, small request batches, and a short overall crawl budget. Private/reserved DNS answers are rejected and a validated address is pinned to the connection. Redirects remain on the original host.
- Each shop has isolated sources, messages, settings, and leads. Draft management needs a 256-bit HttpOnly cookie and expires after seven days. Claimed shops require a verified Supabase user. Public DTOs exclude owner email and claim credentials.
- Chat and create requests are rate limited. Draft shops allow 200 messages a calendar month; Pro allows 1,000. The iframe and embed metadata allow the stored website origin and the app itself; no wildcard CORS for chat or leads.
- Mae answers from the last synced pages, custom Q&A, and product cards when a catalog exists. Owners can resync on demand or on a weekly schedule, offer in-chat booking slots, and export leads. A visit request, when the owner turns it on, still saves an email and a preferred time without holding a calendar slot.
- Automated source matching is intentionally conservative. Some valid questions will need rephrasing or an owner reply. No test can prove arbitrary scraped source content is truthful; owners should preview their own pages before sharing.

## Verification

```sh
npm run lint
npm test
npm run build
npm run start -- -p 3000
npm run test:e2e
```

The browser suite uses an installed Playwright Chromium (`npx playwright install chromium`). It exercises creation, known and unknown answers, source citations, visitor emails, settings, private-owner access, origin restrictions, the actual widget, mobile layouts, reduced motion, keyboard access, and marketing navigation. Browser tests create a clearly named sample shop and a test lead in local data; production services are not mocked as successful.

Build uses Next.js's supported Webpack compiler because this machine blocks Turbopack's local worker port. Supabase magic-link delivery, live model-provider responses, and real email delivery require your service credentials and remain live-integration checks before launch.

Current status, launch limits, and the next build steps are in `PROGRESS.md`. Development evidence in `.shots/` is intentionally ignored by Git.
