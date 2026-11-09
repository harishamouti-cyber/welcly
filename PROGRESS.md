# Welcly progress

Updated 9 November 2026 (competitor feature gap). Read `WELCLY-MASTER-BUILD.md` first.

## Live

Production target: https://welcly.vercel.app (Vercel project `welcly`).  
Supabase `kxprfommvwqtnwowtcer` migrations through `005_feature_gap` (`shop_conversations`, `knowledge_docs`, `shop_members`, widget/billing columns). Note: an unrelated `conversations` table already existed for another product — Welcly uses `shop_conversations`.

## What shipped in this pass

### 1. Re-crawl / resync
- Dashboard **Re-crawl now** button → `POST /api/shops/[slug]/resync`
- Optional automatic **daily / weekly** schedule (`shops.resync_interval`)
- Cron (`/api/cron/catalog`, needs `CRON_SECRET`) refreshes catalogs and due resyncs

### 2. Conversation log
- Every chat saved with `conversation_id`
- Dashboard **Conversations** list + detail
- Simple analytics: chats count, needs-reply, last 14 days, top questions
- **Unanswered questions** report with one-click custom Q&A

### 3. Extra knowledge
- Dashboard **Knowledge**: text notes, Q&A, PDF text paste
- Chunked into the same RAG index via synthetic `pages` + `indexPages`

### 4. Human handoff
- Chat **Talk to a person** → lead `kind=handoff` → Resend email to owner
- Conversation marked `needs_reply`

### 5. Widget controls
- Settings: starter questions, launcher left/right, powered-by toggle (paid can hide), auto-language
- Merged with store-matched color/logo/font
- `embed.js` reads position/color/powered-by from embed API

### 6. Auto-language
- Detects visitor language hint; LLM replies in that language while grounded in chunks
- Toggle in Settings (`auto_language`)

### 7. Team seats
- Dashboard **Team**: invite email → `shop_members`
- Invite email via Resend; members can open the counter when signed in with that email

### 8. Billing scaffold ($24/mo)
- Provider via `BILLING_PROVIDER=lemon|polar`
- Checkout: `POST /api/billing/checkout`
- Webhook: `POST /api/billing/webhook` (activates `plan=pro`)
- Dashboard **Billing** UI
- Env vars (owner adds later — no live keys in repo):
  - Lemon: `LEMON_SQUEEZY_API_KEY`, `LEMON_SQUEEZY_STORE_ID`, `LEMON_SQUEEZY_VARIANT_ID`, `LEMON_SQUEEZY_WEBHOOK_SECRET`
  - Polar: `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_WEBHOOK_SECRET`
  - Shared: `CRON_SECRET`, existing `RESEND_API_KEY`, `EMAIL_FROM`

## Intentionally skipped (this pass)
- Order lookup
- WhatsApp / omnichannel
- Shopify actions / cart

## Still before paying shops
1. Add billing env vars + webhook URL in Lemon/Polar dashboard.
2. Set `CRON_SECRET` for daily catalog/resync.
3. Verify Resend domain for magic links + handoff/invite mail.
4. PDF binary upload (currently paste extracted text).
5. Stronger HMAC verification once live webhook secrets are set.
