# Welcly — Master Build Document

A shop owner pastes their website. In a few minutes they get a live clerk that answers from those pages, can take a visitor email, and lives at a public link plus one embed snippet.

This file is the product, design, and build plan. Drop the companion files into a new Cursor repo: `WELCLY-DESIGN.md` and `WELCLY-CLAUDE.md`. Brand files live in `agenthost-brand/`.

Working title was AgentHost. The product is not a general “build any agent” studio. It is one shop clerk, finished end to end.

---

## 1. The product in plain words

A jewelry shop, salon, clinic, studio, or Shopify store already has a website. Visitors still email the same questions: hours, shipping, prices, “do you have this in blue?” The owner answers them by hand.

Welcly reads the public pages the owner points to. It answers only from that text. If the answer is not there, it says it does not know. It can take a visitor’s email so the owner can follow up. The owner pastes one snippet onto their site, or shares a public link.

That is week 1. Live stock, cart, checkout, and “where is my order?” come later, when the shop connects its store. That later step is a store connection, not a requirement to launch, and not a Shopify app on day one.

---

## 2. Names

**Pick: Welcly.** Short like Penny and Relo. It sounds like “welcome” without saying “AI agent.” The mark is an open shop counter, not a chat bubble or sparkle.

### New names (live-searched; no domain or trademark clearance claimed)

| Name | Why it fits |
|---|---|
| **Welcly** | Welcome clerk. Clear, warm, easy to say. |
| Tendlo | Tending the shop. Soft, invented. |
| Dooriva | The shop doorway. |
| Welmino | Welcome, smaller and friendlier. |
| Vellsy | Soft invented word, Relo-like. |
| Doorlio | Door + a light suffix. |
| Welvoo | Welcome, more lyrical. |
| Hullolet | A small hello at the door. |
| Foloya | Folio / pages of the site. |
| Nookiva | A nook in the shop. |

### Earlier shortlist (still fine)

Welcly, Aislely, Lobbyly, Shopsay, Pagesay, Shoprel, Clerra, Sitehand.

### Do not use

These collide with other products or sit too close to them: AgentHost, Clerkly, Clerk.io, SiteClerk, Shopwise, Frontly, Storely, Replywise, Sitely, Deskly, SitePilot, SiteSpeak, ShopAsk, ShopGuide, ShopPilot, StorePilot, Askora, PagePilot, Tillwise, Askwise, Pagewise, Guestwise, Windowly, Merchly, Visitly, Shophand, Shopnest, Sitefold, Pagefold, Hostly, Siterly, Ansly, Shelfwise, Shopside, Shopra, Floorwise, Aislewise, Greetly, Greeterly, Vendly, ShopQ, Counterly, Hellora, Wavely, PageMate, Shopello.

If Welcly ever feels wrong, next picks are **Tendlo** and **Dooriva**.

---

## 3. Who it is for, and who it is not

**For:** any shop with a public website. Shopify stores, small local shops, bigger brands, salons, clinics, studios. The first buyer is a 45-year-old owner who wants a chat that knows *their* hours and policies, not a developer console.

**Not for week 1:** developers building custom agents, enterprises that need a helpdesk suite, landlords, tutors, “any business type” templates, or shops that only need live order tracking (that is the later store connection).

---

## 4. Honest competitors

Shops can already buy chat agents. Name them plainly so the leftover job stays clear.

- [Chatbase](https://www.chatbase.co/) — docs and site into an embeddable agent.
- [Voiceflow](https://www.voiceflow.com/), [CustomGPT](https://customgpt.ai/), [SiteGPT](https://sitegpt.ai/).
- [SiteSpeak](https://sitespeak.ai/) and [SitePilot](https://www.sitepilot.online/) — paste a site, get an agent.
- Shopify-side: [Gorgias Shopping Assistant](https://www.gorgias.com/playbooks/chapters/shopping-assistant-10), [Clerk.io Chat](https://www.clerk.io/chat), ShopPilot, StorePilot, ShopAsk, ShopGuide.

Welcly does not win by adding more builder tabs. It wins by finishing one job with less ceremony: paste the shop site, get a clerk that stays inside those pages, take an email, embed it. The design should feel like a trusted shop tool, not a model playground.

---

## 5. Week-1 scope

Ship only this.

1. Homepage: one field for the shop URL, one button (“Create my clerk”).
2. After the owner pastes *their own* site, Welcly fetches that public homepage and a short list of same-site pages it links to (about, contact, shipping, FAQ, hours). Save the readable text.
3. Magic-link sign-in before anything is billed. Week-1 demo can create a draft agent, then ask for email to claim it.
4. Dashboard: chat preview against that text, plus the public link and embed snippet.
5. Public page: `/a/[id]` where a visitor can chat.
6. One action: collect the visitor’s email and send it to the owner. Booking a visit is the next toggle, not a second product.

Do not build: a general agent builder, multi-agent sidebar, team seats, analytics suite, WhatsApp, live catalog, cart, checkout, or order tracking.

Success for v1: five shop owners create a clerk; one of them puts it on a real site; someone says it was easy; someone will pay about $24/month to keep it.

---

## 6. Site map and app screens

### Marketing

- `/` Home — paste URL hero, live demo, how it works, pricing, footer.
- `/how` How it works — three steps, one preview of a real answer.
- `/pricing` — one paid plan, what is included.
- `/example` — a public sample clerk (your own demo shop).
- `/privacy`, `/terms`.

### App

- Create / paste URL
- Preview chat
- Embed snippet
- Visitor emails (leads)
- Settings: greeting, brand color, “I don’t know” wording, notify-to email

---

## 7. Homepage copy

**Headline:** Your shop, ready to answer.

**Subhead:** Paste your website. Welcly reads those pages and becomes a clerk that can greet visitors, answer from your own words, and take an email when it should not guess.

**Primary button:** Create my clerk  
**Field placeholder:** https://your-shop.com

**Supporting line:** It only answers from your pages. If the answer is not there, it says so.

**How it works**

1. Paste your site.
2. Talk to the clerk. Correct nothing until it is wrong; then add a short note.
3. Paste one line of code on your site, or share the link.

Do not write “AI-powered,” “revolutionary,” or “the future of support.” Show a real chat: “Do you ship to Canada?” answered from the shop’s shipping page.

---

## 8. Design system

The original AgentHost notes asked for calm, warm, editorial pages: generous whitespace, one action per screen, no hype badges, no emoji in product copy. Those principles stay.

The original cream `#fafaf7` plus orange `#ff5e1a` is the default “AI startup” look (cream paper, terracotta accent, Inter everywhere). Welcly uses a mineral shop palette instead, so it does not look vibe-coded.

| Token | Value | Use |
|---|---|---|
| Paper | `#F3F5F2` | Page background (mineral white, slight green) |
| Ink | `#202820` | Text, logo, rules |
| Mute | `#5C655D` | Secondary text |
| Line | `#D5DAD4` | Hairline borders |
| Raised | `#FFFFFF` | Cards, chat panel, inputs |
| Accent | `#3C5946` | One color only: buttons, links, mark on color |
| Accent hover | `#2F4637` | Primary button hover |

**Type**

- Display and wordmark: [Newsreader](https://fonts.google.com/specimen/Newsreader) (SIL Open Font License; file `agenthost-brand/Newsreader-variable.ttf`). Fluid display `clamp(3.5rem, 9vw, 8.5rem)`, headings `clamp(2rem, 4vw, 4rem)`, letter-spacing about `-0.03em`, line-height about `0.95` on display.
- UI and body: Inter, 1rem to 1.125rem, line-height 1.5.
- Four or five sizes only. No tracked-out all-caps eyebrow over every heading.

**Grid and space**

- 12 columns desktop, 4 columns mobile.
- Gutter 24px desktop, 16px mobile. Outer margin `clamp(16px, 4vw, 64px)`.
- Spacing scale only: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192.
- Radius 8–12px, not 24px. Shadows barely there, never a soft identical card stack.

**Voice**

Do: “Paste your website.” “It answers from your pages.” “If it does not know, it says so.”  
Don’t: “AI-powered,” “unleash,” “revolutionize,” robot jokes, sparkle icons.

**Anti vibe-coded checklist**

- No purple or blue gradients.
- No cream + orange default.
- No sparkle, robot, or lone chat-bubble logo.
- No three identical feature cards with the same kit icons.
- No fade-up on every section. One orchestrated hero moment.
- Marketing site may move; the dashboard stays as calm as Linear.

### Motion (marketing site)

Stack: Next.js App Router, TypeScript, Tailwind, GSAP 3.15 (ScrollTrigger, SplitText, Flip), `@gsap/react`, Lenis 1.3. Animate transform and opacity only.

Signature idea: **the open counter.** The hero is the product working (paste a URL, watch answers arrive from named pages). Not a decorative 3D scene.

| Element | Trigger | Motion | Duration | Ease | Mobile / reduced |
|---|---|---|---|---|---|
| Preloader | First visit | Counter to real load, overlay clip-path up | ≤ 2s, skippable | power4.inOut | Short fade or skip |
| Hero headline | After loader | SplitText lines, mask, yPercent 110 → 0, stagger 0.09s | 1.1s | expo.out | Same, shorter stagger |
| URL field | After headline | Fade / 16px up | 0.8s at `-=0.7` | power3.out | Instant under reduced motion |
| Reveals | Scroll, sparingly | Only headings and the demo frame | 0.9s | expo.out | No scrub, 0.2s fade |
| Primary button | Hover (fine pointer) | Magnetic pull 0.35, label +0.15 | 0.6s | power3.out | Off on touch |
| Cursor | Desktop fine pointer | Dot + lagging ring | 0.15 / 0.5s | power3 | Native cursor on touch |
| Menu | Open | Overlay + staggered links | 1.0s | expo.inOut | Same, no custom cursor |
| Page change | Internal nav | Light panel wipe | 0.7s | power4.inOut | 0.2s fade |
| Grain | Always | 6% tiled noise, pointer-events none | — | — | Freeze animation if reduced |
| Form | Submit / error | Spinner then check; error slide-in, no violent shake under reduced motion | 0.3–0.6s | expo.out | No shake |

Defaults: micro 0.25s, UI 0.5s, reveal 0.9–1.2s, page 1.0–1.4s. `gsap.matchMedia()` for desktop, mobile, and `prefers-reduced-motion`. Lenis lerp 0.1, driven by `gsap.ticker`, not created when the visitor asks to reduce motion.

Targets: Lighthouse mobile performance 85+, accessibility 95+, best practices 95+, SEO 95+. LCP under 2.5s, INP under 200ms, CLS under 0.1.

App UI (dashboard and chat): no custom cursor, no preloader theatre. Small 0.25–0.5s state changes only.

References for restraint, not features: [linear.app](https://linear.app), [stripe.com](https://stripe.com), [vercel.com](https://vercel.com), [notion.so](https://notion.so), [framer.com](https://framer.com), [37signals.com](https://37signals.com). For craft, look at [MECHA](https://www.awwwards.com/sites/mecha) (micro-interactions) and [Scout Motors](https://www.awwwards.com/sites/scout-motors) (product storytelling). Do not copy their layout or assets.

These motion and quality rules come from Haris’s Awwwards playbook and the motion toolkit: one big idea, GSAP + Lenis, startup sites should lead with the product, then add motion.

---

## 9. Logo and icons

Metaphor: an open shop counter. Square corners, one shelf line. It works at 32px.

Chosen mark: `agenthost-brand/welcly-mark.svg` (ink) and `welcly-mark-inverse.svg` (paper on moss).  
Wordmark: `welcly-wordmark.svg` and `welcly-wordmark.png` — outlined letters, no font install required.  
App icon: moss square, paper mark — `welcly-app-icon.svg`, `welcly-app-icon-512.png`.  
Favicons: `welcly-favicon-512.png`, `welcly-favicon-32.png`, `favicon.ico`.

Unused directions (keep, do not mix into the UI): receipt W, doorway, stacked ledger — `unused-*.svg`. A four-up exploration image is `welcly-generated-directions.jpg`.

Product icons, one stroke style: `icon-embed.svg`, `icon-hours.svg`, `icon-email.svg`, `icon-booking.svg`, `icon-unknown.svg`, `icon-source.svg`.

Clear space: at least the width of the counter gap around the mark. Do not rotate, add gradients, or place the mark on busy photos without a moss or paper plate.

---

## 10. How to build it (architecture)

**Stack:** Next.js (App Router, TypeScript) on Vercel. Supabase for auth (magic link), database, and file storage if needed. OpenRouter for models (start with a free or cheap route, then a small paid model). Later billing: Polar or Lemon Squeezy (both list Pakistan on their country pages). Polar’s individual signup still depends on their regional checks. Paddle’s docs say individuals and sole traders are not asked for business identification, but they still review identity and domain; confirm Pakistan eligibility on their current signup. Do not assume Stripe if you have no company.

**Main tables (plain names)**

- `profiles` — owner email
- `shops` — name, site URL, greeting, notify email, public slug
- `pages` — per shop, URL plus the extracted readable text, fetched time
- `messages` — chat role, content, shop id
- `leads` — visitor email, note, shop id

**Creating a clerk**

The owner pastes a URL they control or are allowed to use. The server requests that public page and a limited set of same-host links (for example up to 20 pages), with timeouts and a clear user-agent. It extracts visible text (title, headings, paragraphs, list items). It stores that text with the source URL. It does not try to log in, go around access walls, or read other people’s private admin pages.

**Answering**

Build a system prompt: you are this shop’s clerk; you may only use the supplied page text; quote or cite the source page title when useful; if the text does not contain the answer, say you do not know and offer to take an email. Send the most relevant page excerpts with the visitor’s question (simple keyword or embedding search later; week 1 can fit summarized page text into the prompt if the shop is small). Temperature low.

**The email action**

When the visitor wants a human, or the clerk cannot answer, show a short email field. Save to `leads` and notify the owner.

**Public link and embed**

- `yoursite.com/a/[slug]` — hosted chat.
- Embed: a small script tag that renders the widget on the shop’s site and talks to your API. Rate-limit by shop and IP. CORS only for known embed origins plus your app.

**Models and cost**

Start on OpenRouter free or cheap routes (or Groq / Gemini free tiers). Move to something like GPT-4o-mini when quality needs it. Cap monthly messages per shop on the $24 plan. One paying shop should cover many short chats if answers stay grounded and brief.

**Safety basics**

- Ground every answer in stored page text.
- Keep each shop’s pages and chats separate.
- Rate-limit create-clerk and chat.
- Show a short acceptable-use line: paste sites you are allowed to use.

---

## 11. Four-week plan

**Week 1 — the clerk works.** Project setup, Supabase tables, paste URL, fetch public pages, chat preview, public `/a/[slug]`. No marketing theatre yet; a simple, correctly typeset app shell in the design tokens is enough.

**Week 2 — someone can put it on a site.** Embed snippet, visitor email capture, magic link to claim the shop, basic settings (greeting, notify email). Ask two people you know who have a shop site to try it.

**Week 3 — the public website.** Marketing pages with the design system and the motion table above. Hero is a working demo. Pricing page. Example clerk. Favicon, OG image, privacy and terms.

**Week 4 — charge and listen.** Hook Polar or Lemon Squeezy (or Paddle if you confirm it). Message cap on the paid plan. Get to five real owners. Watch where the clerk is wrong (missing page, stale hours) and fix ingestion or the “I don’t know” path before adding features.

After that, and only if owners ask: connect the store for live products and order lookup. That is a later feature.

---

## 12. Pricing

Propose **$24/month** after a short trial (for example 7 days or a message cap). One shop, embed, email leads, enough messages for a small site. Say the number on the pricing page without a maze of tiers.

Why $24: high enough to be a real product, low enough for a single shop, close to what owners already see near the $19–$30 band, and simpler than usage-only pricing at the start.

---

## 13. Launch checklist

- Five owners created a clerk from a real site.
- At least one embed is live on a real shop.
- “I don’t know” happens instead of invented hours or prices.
- Visitor emails arrive for the owner.
- Magic link works.
- Paid checkout works on Polar or Lemon Squeezy (or confirmed Paddle).
- Privacy and terms are published.
- You watched three real chats and fixed the worst miss.

---

## 14. Master prompt — build the week-1 product

Paste this into Cursor as the project brief.

```
You are building Welcly, a standalone Next.js SaaS (not a Shopify app).

A shop owner pastes their own website URL. Fetch that public page and a limited set of same-host public pages it links to (about, contact, shipping, FAQ, hours; cap the count; use timeouts). Extract readable text. Store it in Supabase with the source URL.

They get a live chat that answers only from that text. If the answer is not in the text, the clerk says it does not know and can collect the visitor’s email for the owner.

Stack: Next.js App Router, TypeScript, Tailwind, Supabase (magic link later this week; a claim-email step is fine after create), OpenRouter for the model. Deploy on Vercel.

Design tokens (do not invent new ones):
- Paper #F3F5F2, ink #202820, mute #5C655D, line #D5DAD4, raised #FFFFFF, accent #3C5946
- Newsreader for display headings, Inter for UI and body
- Radius 8–12px, spacing scale 4/8/12/16/24/32/48/64/96/128/192
- No purple/blue gradients, no “AI-powered” badges, no emoji in product copy, no robot or sparkle logos
- Use brand assets from /brand: welcly-mark.svg, welcly-wordmark.svg, icons

Screens to ship now:
1. Marketing-simple homepage with URL field and “Create my clerk”
2. Dashboard with chat preview
3. Public /a/[slug] chat
4. Embed snippet page (can be a copy box even if the script is minimal)
5. Lead email capture in the chat

System prompt rules: clerk for this shop only; use supplied page text; cite the source page title; never invent policies, prices, or hours.

Do not build a multi-agent builder, analytics, teams, WhatsApp, cart, or order tracking.

Write real copy. After each slice, show me what to open in the browser.
```

---

## 15. Master prompt — marketing site

```
You are an award-winning creative developer. Design and build the Welcly marketing site.

Brand: Welcly
Niche: a clerk for shops, created by pasting the shop’s website
Audience: shop owners (stores, salons, clinics, studios), often non-technical
Vibe: calm, mineral, editorial
Goal: they paste their URL and create a clerk
Big idea: the open shop counter — the site feels like walking up to a quiet counter, not like a tech console
Signature interaction: the hero is the product (paste URL, see a real answer drawn from a named page)

Tokens: paper #F3F5F2, ink #202820, mute #5C655D, line #D5DAD4, accent #3C5946.
Display font: Newsreader. Body/UI: Inter.
Grid: 12-col desktop, 4-col mobile, spacing scale 4–192 only.
Motion: GSAP 3.15 + @gsap/react + Lenis 1.3. expo.out for reveals, power4.inOut for transitions, power3.out for UI. One hero moment (SplitText headline after a short real preloader). Do not fade-up every section. No custom cursor or magnetic buttons on touch. Respect prefers-reduced-motion (no Lenis, no scrub, 0.2s fades). Grain overlay at ~6% opacity.

References for restraint: linear.app, stripe.com, vercel.com, notion.so, framer.com, 37signals.com.
Do not copy other sites’ assets or layouts.

Hard rules: mobile-first; animate transform and opacity only; semantic HTML; AA contrast; no generic AI look (no cream+terracotta, no identical soft cards, no all-caps eyebrows everywhere, no gradient blobs).

Pages: Home, How it works, Pricing ($24/month), Example, Privacy, Terms.
Copy is already in WELCLY-MASTER-BUILD.md — use it, do not invent hype.

Build order: static semantic layout first, then desktop motion, then mobile and reduced-motion, then performance. Self-review against the motion numbers and the generic-look check.
```

---

## 16. Later

Only after five owners are using the clerk: let a shop connect its store so the clerk can see live products and look up an order. Still Welcly, still one product. Not a new builder platform.

---

## 17. File list

- `WELCLY-MASTER-BUILD.md` — this plan
- `WELCLY-DESIGN.md` — tokens and motion for the repo
- `WELCLY-CLAUDE.md` — Cursor / Claude rules
- `agenthost-brand/` — mark, wordmark, favicons, app icon, UI icons, Newsreader font and license
