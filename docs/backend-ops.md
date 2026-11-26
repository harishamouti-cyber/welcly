# Backend operations

Welcly is a no-code chatbot builder for shops: Shopify stores, small local shops, salons, clinics, studios and bigger brands. A shop pastes its website, Welcly reads the public pages and creates a live chatbot (named Mae by default). The chatbot answers only from that site, captures leads and can book a visit. The shop gets a dashboard and an embed snippet.

This page is what the owner sets in Vercel and Supabase. Keys stay in the host dashboard, never in git.

## Data model

- One shop account = one Supabase user (`owner_id`).
- One chatbot = one row in `public.shops`. Every chatbot table (`pages`, `page_chunks`, `messages`, `leads`, `bookings`, `knowledge_docs`, …) is scoped by `shop_id`, which is the chatbot id.
- `public.chatbots` is a read-only view over `public.shops` with chatbot naming. It uses `security_invoker`, so the same RLS policies apply.
- `create_chatbot(shop_data, page_data, max_chatbots)` creates a chatbot and its first pages. It refuses to go over `max_chatbots` for that owner (advisory lock, so two parallel creates cannot both slip in). `create_clerk` is kept as a thin alias during the rollout; drop it in a later migration.
- `public.account_usage` holds one monthly message pool per owner. `consume_account_message` counts a message atomically against the pool and the chatbot row.

## Plans

| Plan | Chatbots | Messages a month |
| --- | --- | --- |
| Draft | 1 | 200 |
| Pro | 3 | 1,000 |

Limits belong to the account. Messages are shared across all of an owner's chatbots. An unclaimed draft (no owner yet) uses its own counter. The plan is checked before the crawl starts and again inside `create_chatbot`. Claiming a draft counts as creating a chatbot. A billing webhook updates the plan on every chatbot the owner has. After a downgrade, existing chatbots stay but no new one can be added and the 200 message pool applies. Owners delete a chatbot with `DELETE /api/shops/{slug}`.

## Chatbot settings

Each chatbot has: name (`bot_name`, default Mae), welcome message (`greeting`), tone (`friendly`, `professional`, `playful`, `concise`), brand color, allowed domains for the embed, lead capture on/off (`leads_enabled`), booking on/off (`booking_enabled`) and languages (`languages`, empty = follow the visitor). Settings are saved with `PATCH /api/shops/{slug}/settings`.

Lead capture off: the chatbot never asks for an email and the leads endpoint refuses email and handoff leads. Booking off: no open times, no booking link, no visit requests, and the bookings endpoint refuses.

## Embed

Each chatbot has two options on Dashboard → Embed:

- Script: `<script src="https://welcly.vercel.app/embed.js" data-chatbot="{slug}" defer></script>` (the old `data-shop` attribute still works).
- Iframe: `<iframe src="https://welcly.vercel.app/a/{slug}?embed=1" …></iframe>`.

Both respect the allowlist: the chatbot's own site plus its allowed domains. `/api/embed/{slug}` answers only those origins, and `/a/{slug}` sends `Content-Security-Policy: frame-ancestors` with the same list.

## Migrations

Run in order in the Supabase SQL editor, or with the Supabase CLI. `011_chatbot_builder_pivot.sql` is the chatbot builder migration. It only adds columns, a view, a table and functions, never drops data, and is safe to run more than once.

## Supabase auth URLs

Project `kxprfommvwqtnwowtcer`. Authentication → URL configuration:

- Site URL: `https://welcly.vercel.app`
- Redirect allow list:
  - `https://welcly.vercel.app/auth/callback`
  - `http://localhost:3000/auth/callback`
  - `https://*.vercel.app/auth/callback` if the project allows wildcards, otherwise add each preview host you use

Magic links use the live request origin (`emailRedirectTo`), so a preview sends people back to that preview. The callback also accepts `token_hash` + `type` (Supabase email OTP) as well as the PKCE `code`.

## Vercel env

Set on Production and Preview (Preview may omit billing secrets until you test checkout):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL=https://welcly.vercel.app` on Production only. Leave it unset on Preview so redirects stay on the preview host.
- `CRON_SECRET` (Vercel Cron sends `Authorization: Bearer`)
- One or more model keys. Order used at runtime: Azure, OrcaRouter, AgentRouter, Gemini, Groq, OpenRouter. See `.env.example`.
- `RESEND_API_KEY` and `EMAIL_FROM` after the domain is verified
- Billing vars for the chosen `BILLING_PROVIDER`

`WELCLY_LOCAL_MODE` must be unset in production.

## Resend

Verify the domain used in `EMAIL_FROM` (DNS records Resend shows). Without both `RESEND_API_KEY` and `EMAIL_FROM`, lead mail, booking mail, and the weekly report no-op and return success. Magic-link mail is sent by Supabase, not Resend — configure the Supabase SMTP or the built-in sender separately.

## Billing webhooks

`BILLING_PROVIDER` is `lemon` (default), `polar`, or `paddle`. Signature checks reject the request when the secret is missing or the HMAC does not match.

| Provider | Webhook URL | Header | Secret env |
| --- | --- | --- | --- |
| Lemon Squeezy | `https://welcly.vercel.app/api/billing/webhook` | `X-Signature` | `LEMON_SQUEEZY_WEBHOOK_SECRET` |
| Polar | same | Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`) | `POLAR_WEBHOOK_SECRET` |
| Paddle | same | `Paddle-Signature` | `PADDLE_WEBHOOK_SECRET` |

Lemon Squeezy and Paddle are the providers to evaluate for a Pakistan-based merchant. Confirm each provider’s current merchant country rules before collecting money. This deploy does not switch the default away from Lemon Squeezy.

## Cron

`vercel.json` schedules:

- `/api/cron/catalog` daily at 06:00 UTC (resync)
- `/api/cron/report` Mondays at 15:00 UTC (one report per chatbot)
- `/api/cron/usage` on the 1st at 00:10 UTC (per-chatbot message counters; the account pool is keyed by month so it needs no reset)

Each job requires `CRON_SECRET`. Usage reset and the weekly report record a `cron_runs` row so a second fire in the same bucket does nothing.

## Chatbot API and webhooks

Competitors such as Chatbase and SiteGPT expose a key and event webhooks. Welcly does the same per chatbot.

- Create a key in Studio → Appearance. It is shown once and stored as a hash. Call `POST /api/v1/chat`, `GET /api/v1/usage`, and `GET /api/v1/leads` with `Authorization: Bearer wlc_...`.
- A webhook URL in the same settings screen receives `lead.created`, `booking.created`, `answer.created`, and `answer.missed`. The body is signed with `X-Welcly-Signature` (hex HMAC-SHA256 of the raw body, secret shown once when the URL is first saved).
- “Extra voice notes” and the tone setting change style only. Answers still have to come from the crawled pages.
- “Pages the chatbot should skip” keeps paths like `/blogs` or `/account` out of the next crawl.
- Visitors can mark an answer helpful. The rate is on `GET /api/shops/{slug}/analytics`.
- An owner can reply on a conversation. That clears “needs reply”.

## Health

`GET /api/health` returns `{ ok, database, auth, providers, billing, email }` and never includes secrets.
