# Welcly progress

Updated 10 November 2026 (Mae design overhaul). Read `WELCLY-MASTER-BUILD.md` first.

## Live

Production target: https://welcly.vercel.app (Vercel project `welcly`).  
Supabase `kxprfommvwqtnwowtcer` migrations through `005_feature_gap` (`shop_conversations`, `knowledge_docs`, `shop_members`, widget/billing columns). Note: an unrelated `conversations` table already existed for another product — Welcly uses `shop_conversations`.

## What shipped in this pass (Mae design overhaul)

Built on top of the competitor feature-gap branch (PR #5) so nothing is lost.

### Name
- AI helper renamed from **clerk** → **Mae** across UI, widget, dashboard, emails, and code strings (Supabase RPC `create_clerk` kept).

### Look
- Paper `#F3F5F2`, ink `#202820`, moss `#3C5946` only accent; Newsreader + Inter; open-counter mark; subtle grain.

### Homepage (Awwwards-aimed)
- Typing headline + live URL create for Mae
- Moss-panel Mae card carousel (product, booked, email saved, Canada shipping)
- Expanding shop panels (boutique / salon / clinic / cafe / studio) with B&W → moss tint + Q&A bubble
- Counter opens on scroll revealing Mae’s greeting (one big idea)
- Horizontal scroll steps, chapter story 01/02/03, counter-mask image reveal
- Before/after slider, real count-up stats, shop-type marquee
- Phone + laptop mockups, light→dark theme swap, giant Welcly wordmark

### Motion
- GSAP + ScrollTrigger + Lenis, SplitText, magnetic buttons, custom cursor (fine pointer), page curtain, branded loader; respects `prefers-reduced-motion`; mobile simplifies pin/scrub

### Create / dashboard / embed
- Create flow: live steps — reading pages, finding products, learning answers, Mae is ready
- Dashboard: Mae status up front; denser public-link copy row
- Embed: platform install steps (Shopify, Wix, Squarespace, WordPress, HTML), live preview, color + position

### Extras
- Niche tint when pasting a recognizable shop URL
- Easter egg: type `MAE`
- `/changelog`
- Designed 404
- Optional UI sounds (off by default)
- Editorial Unsplash photos + `public/photos/CREDITS.md`

## Prior pass (still in tree): competitor feature gap
Re-crawl, conversations, knowledge, handoff, widget controls, auto-language, team seats, billing scaffold — see git history / PR #5.

## Intentionally skipped
- Order lookup, WhatsApp/omnichannel, Shopify actions (unchanged)

## Still before paying shops
1. Add billing env vars + webhook URL in Lemon/Polar dashboard.
2. Set `CRON_SECRET` for daily catalog/resync.
3. Verify Resend domain for magic links + handoff/invite mail.
4. PDF binary upload (currently paste extracted text).
5. Stronger HMAC verification once live webhook secrets are set.
