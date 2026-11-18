# Backend operations

What the owner sets after the backend-harden deploy. Keys stay in the host dashboard, never in git.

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
- `/api/cron/report` Mondays at 15:00 UTC
- `/api/cron/usage` on the 1st at 00:10 UTC (message counters)

Each job requires `CRON_SECRET`. Usage reset and the weekly report record a `cron_runs` row so a second fire in the same bucket does nothing.

## Shop API and webhooks

Competitors such as Chatbase and SiteGPT expose a key and event webhooks. Welcly does the same per shop.

- Create a key in Studio → Appearance. It is shown once and stored as a hash. Call `POST /api/v1/chat`, `GET /api/v1/usage`, and `GET /api/v1/leads` with `Authorization: Bearer wlc_...`.
- A webhook URL in the same settings screen receives `lead.created`, `booking.created`, `answer.created`, and `answer.missed`. The body is signed with `X-Welcly-Signature` (hex HMAC-SHA256 of the raw body, secret shown once when the URL is first saved).
- “How Mae should sound” is tone only. Answers still have to come from the crawled pages.
- “Pages Mae should skip” keeps paths like `/blogs` or `/account` out of the next crawl.
- Visitors can mark an answer helpful. The rate is on `GET /api/shops/{slug}/analytics`.
- An owner can reply on a conversation. That clears “needs reply”.

## Health

`GET /api/health` returns `{ ok, database, auth, providers, billing, email }` and never includes secrets.
