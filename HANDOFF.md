# Welcly handoff

## Redesign v2, from scratch — branch `design/award-redesign` (PR #17, stacked on #16, 2026-11-19)

- Owner asked to drop the green, the serif and the orb. New system in `WELCLY-DESIGN.md` v2: porcelain `#F1F2F4`, ink `#121733`, mute `#565C75`, line `#D8DBE3`, enamel `#2438A8`, brass `#E3B341`; Archivo (expanded) + Geist; no all-caps labels, no italic accents. Tokens swapped in `globals.css`, `edition.css` (every off-token hex mapped to a token), brand SVGs, default chatbot colour, OG image.
- Homepage (`src/app/page.tsx`, `src/app/home.css`): one full-screen three.js scene (`src/components/scene/`) — a sunlit shop counter with window shadows, shelves, a bell and a laptop. Scroll story in 5 steps: paste URL on the laptop screen, pages read, the Welcly hub (enamel tile, brass mark) drops in and docks, the screen becomes the chat, then lead / booking / missed-question cards rise. Phones and reduced motion get one composed still frame and stacked steps.
- After the scene: questions by shop type (tabs, Flip, marked as examples), how an answer is made (4 steps + the "I don't know" path), features, the settings playground, a Studio preview (sample data), languages, hand-off to a person, team/CSV/API/webhooks tabs, careful-by-default (public pages, 220-page cap, allowed domains), install + platforms, a scroll-lit statement of what it won't do, pricing from `PLAN_LIMITS`, 10 FAQs, closing CTA. Footer wordmark set in type.
- Research: `docs/design-research.md` fourth pass (Awwwards SOTY/SOTM, competitors, Anthropic `frontend-design`, `taste-skill`, `ui-ux-pro-max`). Motion table: `docs/motion-spec.md` v2.
- v2.2: `/pricing` rebuilt (plans + honest comparison table: only chatbot count, messages and hiding the badge differ by plan; resync, Monday report, lead/booking emails, team, CSV, API and webhooks are on both, as in the code). `/how` rebuilt (4 steps with details, answer path, live sample demo). Login restyled. v2 header and shared styles are global (`home.css` loaded in the layout). Off-scale corner radii normalised to 8/12. Studio checked by eye on a local draft (example.com): the arrival panel and next-step cards are now calm white, Studio titles capped. New OG image (Archivo, enamel). Dead code removed: old `components/home/*`, `offer-reel`, `place-switch`; homepage parts now live in `components/home/` and `components/scene/`.
- v2.3: Settings has a "Delete this chatbot" danger zone (`components/delete-chatbot.tsx`, type the name to confirm, calls the existing owner-only `DELETE /api/shops/{slug}`, then goes to `/dashboard`). Drafts see a claim note instead. The 403 path was checked locally; a real owner delete needs Supabase auth, so it was not run end to end.
- v3 scene (`components/scene/counter-scene.tsx`): 2x render with soft 4096 shadows, ground-truth AO, light bloom, MSAA, marble counter, tiled floor, detailed laptop (keys, trackpad, bezel), light shafts and dust; adaptive drop to 1.25x without AO on slow machines. Scene shop is now The Stillroom (the real sample). Step 6: the laptop screen becomes the real sample chatbot (CSS3D + `ChatPanel`), checked by asking "Do you ship to Canada?" (answered with sources). Soft bell when the hub docks, only with sound on. Poster stills in `public/scene/` (captured from the scene with Playwright) show while WebGL loads.
- Studio: real screenshots in `public/studio/` (settings with live preview, reading progress) on the homepage; dark mode toggle in the Studio header (`components/studio-theme.tsx`, follows the system until chosen; widget preview stays light). Broken shop logo in the chat header now falls back to the mark.
- Quotes: `src/lib/testimonials.ts` is empty on purpose; the homepage section appears only when real, permitted quotes are added.
- Seen while capturing: a local draft from example.com stays at "1 / 7 pages" (its other links leave the host). Worth a look in the crawl code; not changed here.
- v4: sample business is now **Northbank Coffee** (fictional roaster and café, `northbank.example`, slug `northbank-coffee`); name, address and slug live in `DEMO_NAME`, `DEMO_SITE_URL`, `DEMO_SLUG` in `src/lib/demo.ts` and every route/test reads them from there. Haze over the laptop removed (the additive light-beam planes are gone; dust kept behind the counter). Shadow maps back to 2048 to save memory. Hero: opening camera glide, hub drops in and hovers/turns before it docks, plant sways. Middle sections: headline line reveals, drifting topic rows, pinned horizontal feature gallery (desktop), Studio screenshot zoom, typed-in language chat, list staggers, price count-up, closing scale, footer letters. Custom cursor ring and the Next.js dev badge removed. Docs: `docs/motion-spec.md` v4 table.
- v5: new logo — the hub mark (enamel tile, brass speech ring) in `public/brand/*`, `src/app/icon.svg`, inline `LogoMark`; used in header, Studio, `/a/[slug]`, favicon, app icon, OG image. On-demand 3D hubs (`components/three/hub-3d.tsx`, WebGL only while on screen) on the pricing cards (1 vs 3), the closing section and the How hero. Fake opening splash removed. Header full width. Research: `docs/design-research.md` fifth pass (11 skill repos read).
- v6 polish from 11 more design skills (see `docs/design-research.md` sixth pass). Reduced motion now verified with Playwright emulation (desktop + phone); axe-core: 0 WCAG A/AA violations on six pages.
- v7: smart header, phone header and full-screen menu fixed, before/with Welcly section, changelog entries, axe 0 violations on 10 pages.
- Not verified: Studio pages for a claimed account (only a draft was checked).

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
