# Welcly handoff

Last updated: 2026-11-18. Branch `cursor/chatbot-pivot`, stacked on PR #15 (`cursor/backend-harden-2ca1`), which is stacked on PR #14.

## What Welcly is now

A no-code chatbot builder for shops (Shopify stores, small local shops, salons, clinics, studios, bigger brands). Paste a website, Welcly reads the pages and creates a live chatbot named Mae by default. It answers only from that site, captures leads, can book a visit. Dashboard plus an embed snippet (script or iframe).

## Done on this branch

- Clerk / agent naming replaced with chatbot in copy, API errors, emails, docs and comments. "AgentRouter" stays (provider name). undici `Agent` stays (library class).
- Migration `supabase/migrations/011_chatbot_builder_pivot.sql`:
  - new chatbot settings columns on `shops`: `bot_name`, `tone`, `leads_enabled`, `booking_enabled`, `languages`
  - `create_chatbot(shop_data, page_data, max_chatbots)` replaces `create_clerk` (alias kept)
  - `public.chatbots` view (security_invoker, so RLS applies)
  - `public.account_usage` + `consume_account_message` for one shared monthly pool per owner
  - backfill: owners with an active Pro chatbot get Pro on all their chatbots
- Plan limits in `src/lib/plans.ts`: Draft 1 chatbot / 200 messages, Pro 3 chatbots / 1,000 messages, shared per account.
- Limit checked before the crawl, inside the database function and when claiming a draft. Billing webhook updates every chatbot of the owner. `DELETE /api/shops/{slug}` deletes one chatbot (owner only).
- Settings: name, welcome message, tone, color, allowed domains, lead capture, booking, languages (API + existing settings form, no restyle).
- Embed: `embed.js` takes `data-chatbot` (old `data-shop` still works), uses the chatbot name. Embed page offers an iframe snippet. Both respect the domain allowlist.
- Tests: `tests/chatbot-pivot.test.ts` (plan limits, shared pool, renamed DB objects, settings, embed). `tests/clerk.test.ts` renamed to `tests/chatbot-core.test.ts`. Test files now run one at a time because they share the local `.data` store.

## Database

- Migration 011 applied on Supabase project `kxprfommvwqtnwowtcer` on 2026-11-18 (via the Supabase connector).
- Checked after: 5 new columns, `chatbots` view (security_invoker), `account_usage` (RLS on), `create_chatbot`, `consume_account_message`, `create_clerk` alias. 21 chatbots, all unclaimed drafts, all named Mae. anon cannot call the new functions or read the view. Dry run of `create_chatbot` worked and was rolled back.
- Supabase security advisor: no new findings. Existing ones: `cron_runs` / `rate_limits` have RLS but no policy (intended, service role only), `match_chunks` and `set_updated_at` have no fixed search_path, `vector` lives in `public`, leaked password protection is off.

## Waiting on the user

- Merge PR #14, then #15, then #16, and deploy. The database is already ready for the new code, and the old deploy still works.

## Next

- After this branch is live everywhere, a small migration can drop `create_clerk`.
- UI redesign is the user's (this branch changed copy only).
