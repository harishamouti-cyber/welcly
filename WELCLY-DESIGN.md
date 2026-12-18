# Welcly DESIGN.md

Read this before writing any UI. Do not invent colors, fonts, easings, or spacing.

Version 2, 2026-11-19. The owner asked for a from-scratch redesign: the moss green, the serif and the orb are gone. This file replaces version 1.

## v21 Studio "Crisp blue and white" (2026-12-19, chosen by the owner)
The owner asked for a much better Studio that keeps the brand's blue and white. They chose "Crisp blue & white" over a solid blue menu and over polish-only. Styles live in `src/components/studio-v10.css`, loaded after studio-v9.css with the same scope. Marketing pages are unchanged.
- Studio tokens (light): canvas `#F5F7FB` (white with a faint blue cast), stone `#EDF1F8`, surfaces `#FFFFFF`, ink `#141B2D`, mute `#5B6478` (5.5:1 on the canvas), hairline `#E2E7F0`, Welcly blue `#2D5BFF` (hover `#2447D9`). Text on a blue tint is `#2447D9` on `#EEF2FF` (6.3:1).
- Studio tokens (dark): `#0A0D14` / `#121725` / `#222A3B`, ink `#EDF0F7`, mute `#98A2B8`, accent `#6E8BFF`. Buttons stay `#2D5BFF` with white text.
- Frame: the top bar, menu and preview column are solid white, and the work sits on the tinted canvas. The current page in the menu is a blue-tint pill with blue text and a filled icon. Count badges are solid blue.
- Main buttons are Welcly blue: 40px tall, radius 10, white text, a soft shadow and a blue focus ring. Secondary buttons are white with a hairline. This replaces the ink buttons inside the Studio only.
- Selected states are blue everywhere: inbox filters, Settings sections, the date range, Knowledge tabs, choice cards and the open conversation.
- Fields are 40px, white, with a blue focus border and ring. Selects use a drawn chevron.
- Folded rows open with a blue chevron, not the browser triangle.
- One type scale: page titles 2rem/650, section titles 1.125rem, card titles 15.5px, body 14.5px.
- Cards: white, hairline, radius 14, one soft shadow. "Your next step" is the only lifted card, with a faint blue wash. Settings sections below the form are cards. Stats are one card split by 1px hairlines and wrap to two columns on phones.
- Inbox: shopper messages are blue bubbles and Mae's are white. "Mae answered this" is a green-tinted line. While a chat loads, three placeholder bars show instead of "Loading…". The stray "Details" label above the reply form is gone.
- The chatbot preview keeps the public widget's own tokens, so it looks exactly as visitors see it.

### Motion Spec Table (v21, approved by the owner)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Studio page content | page change | y 6 -> 0, opacity 0 -> 1 | 220ms ease-out | same | instant |
| Your next step bar | load | scaleX 0 -> 1, 60ms stagger | 520ms ease-out | same | static |
| Folded sections | open | y -4 -> 0, opacity 0 -> 1 | 220ms ease-out | same | instant |
| Inbox conversation | select | opacity 0 -> 1 | 180ms ease-out | same | instant |
| Loading chat | fetch | placeholder opacity 1 -> 0.45 -> 1 | 1.4s loop | same | static bars |
| Buttons | press | scale 0.98 | 150ms ease-out | same | none |
| Rows, menu items | hover | blue tint background | 150ms ease-out | n/a | instant |
| Saved / Copied check | done | scale 0.85 -> 1, fade | 280ms ease-out | same | instant |

Checks: axe (WCAG 2.0, 2.1 and 2.2 A/AA) on 11 Studio pages in light and dark found 0 violations, and nothing scrolls sideways at 390px.

## v20.8 Contact and place answers, demo maker (2026-12-11)
- Contact questions answer with the shop's own email or phone (contact page first, then help and FAQ pages; never stockists, a podcast or a blog). A contact page that is only a form gets "You can reach the team through the contact form" with the link. Footer emails and phone numbers are read; Cloudflare-hidden emails are decoded.
- "Where are you based?" looks for the address when the site never says "based"; products never answer where, when or how to reach the shop.
- /ops: "Make demos for shops": paste up to 10 sites, each gets a draft chatbot, a demo link and a short note to copy. Same list style as the funnel page.

## v20.7 Right install steps, tighter quotes (2026-12-10)
- Put it on your site opens on the shop's own builder (Shopify, WordPress, Wix, Squarespace, Webflow), recognised at the first read; other builders stay one tab away.
- Chat without a model: a quote skips label lines (a heading or a price with no full stop) before the sentence that answers; contact questions open on the email or phone number; hours need a time or a day and "where are you" needs a place, or the chat says it doesn't know.
- A failed sign-in email now tells the shopper their chatbot is safe in this browser, and alerts the founder.

## v20.6 Founder funnel and honest quotes (2026-12-10)
- /ops (founder only, by OPS_EMAILS): six funnel steps from "Pasted a site" to "Paying", for the last 30 days and all time. Each row has a thin accent bar on stone (8px, 4px radius), the count, and the share of the step above in mute. Below: why tries failed and the latest failed sites, in the status-list style. No new colors or motion.
- Chat, when no model reads the passages: "Do you sell X?" answers only when X is a product name, a page title, or a sentence where the shop says it sells, offers or has X. Otherwise it says it doesn't know and offers to ask the shop.

## v20.5 Manifesto contrast (2026-12-09)
- The homepage manifesto's unread words start at opacity 0.5 (was 0.2): #888786 on the stone paper, 3.18:1, which passes WCAG AA for large text. Words still darken to full ink as they are read. Homepage axe: 0 issues (was 35).

## v20.4 Walkthrough fixes (2026-12-09)
- Honest by default: lines that promise email ("A report every Monday", "An email for each lead", "Monday report email") show only when email is configured. Billing shows a disabled "Coming soon" until a payment provider is configured.
- Drafts: "Your chatbots" lists drafts this browser holds, with days left and a Claim button; the claim banner says how many days are left (drafts open for 7 days from the browser that made them).
- Homepage: live tiles rest on a finished question and answer when scrolled away, and hold each finished answer longer. Pricing is one line (Free today, paid from $24 coming soon, See all plans). The page ends on the paste box. The Studio picture is the Conversations inbox (public/studio/light-inbox.jpg).
- Studio Home: the setup checklist folds into "Your next step" ("See all 5 steps"). What Mae learned, Last re-read and Keep pages fresh moved to Knowledge; the demo handover moved to Put it on your site; the share-link card was removed (Put it on your site already has it).
- Conversations: inbox first, then missed questions, then "Patterns" and "Tools" headings. Day labels read "6 Dec".
- Settings: five section buttons show one group at a time; Find a setting searches all of them; an empty required field or a link to a field opens its section.
- Short public pages (grader, sign in) use the compact footer without the big wordmark. The grader explains its report before it runs.
- Bookings: the chosen time is written out under the picker ("Sunday, 13 December 2026 at 10:30").

## v20.3 Studio, the rest (2026-12-09)
- First run: when the next step is "Make it look like your shop", "Your next step" asks three questions in place (name, tone as four choice cards in a 2×2 grid, ask-for-email yes/no) and saves with one button; a link leads to colour and welcome message in Settings.
- Answer health: one Home card replaces the separate trust report and "marked not helpful" cards. Rows: trust check, answer-test streak, not-helpful answers; green check (#1f8a4c) when fine, orange warning (#c2410c) when it needs a look.
- Answer tests: the last 20 runs are kept (setup.test_runs) and shown as a strip of small bars (accent = all passed, orange = something failed) with one sentence ("Everything has passed in the last 5 runs, since 4 Dec.").
- Empty Leads and Conversations show one example in a dashed box tagged "Example"; it can't be clicked and uses the product's real wording.
- Settings: webhook, skipped pages, allowed domains and voice notes each have one line saying what they really do.

## v20.2 Studio, next round (2026-12-09)
- Home: once setup is done, the numbers row (messages, leads, ratings) leads the page under "Your next step"; while setting up it stays lower.
- Conversations: the filter and search are kept in the address (`?filter=needs_reply&q=…`), so a refresh or a shared link opens the same list.
- Leads: each address has a small "Copy" button that becomes "✓ Copied".
- Settings: "Find a setting" filters the 36 settings by their words; empty groups hide; a status line says how many match. Searching never marks the form as unsaved.
- Activity: the menu item is "Security and activity", and "Activity" is in Jump to.
- Tap targets: every Studio control is at least 24px (WCAG 2.2); checkboxes and radios are 20px; the Checked badge is 24px tall. Inline links in sentences are exempt.

## v20.1 Studio top 5 (2026-12-09)
- Home opens with "Your next step": step N of 5, the step's title and one line, one ink button, and a five-segment progress bar (accent for done, tint for next). The full checklist stays lower on the page.
- "Needs you" is an inbox: each missed question opens in place (details/summary, "Answer" cue in accent) to a textarea and "Save answer"; answered ones leave the list and "All answered" shows when it's empty.
- The owner's Studio preview chat shows "Fix this answer" under each of Mae's replies (`ChatPanel ownerSlug`); the public widget never does.
- Settings: a sticky Save bar appears when anything changes ("You have unsaved changes."), then shows "✓ Saved"; leaving with unsaved changes asks first.
- Phones: a bottom tab bar (Home, Inbox, Leads, Settings; fill icon and accent for the current page; accent count badges; safe-area padding). The swipeable page row stays at the top for everything else.

## v20 Motion language (2026-12-09, owner: "do all", the Awwwards-level pass)
One timing set and one easing for the whole product (`system.css`): `--ease-out` cubic-bezier(0.16, 1, 0.3, 1), `--dur-quick` 150ms, `--dur-settle` 280ms, `--dur-reveal` 520ms. Transform and opacity only (the highlight animates paint-only background-size). Every item is off under prefers-reduced-motion. The Studio stays calm: no page-load choreography, no scroll effects, no custom cursor. Gradient text and the bouncy easing are removed from the homepage ("60 sec" is solid accent, "I don't know." solid white in its ink bubble).

### Motion Spec Table (v20)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Buttons, pills, option chips | press | scale 1 -> 0.98 | 150ms ease-out | same | none |
| "Copied" / "Saved" with check | after copy or save | scale 0.85 -> 1, opacity 0 -> 1 | 280ms ease-out | same | instant |
| Studio page content | page change | opacity 0 -> 1 (menu and bar stay) | 180ms ease-out | same | instant |
| Chat product cards | answer with cards | y 8 -> 0, opacity 0 -> 1, 60ms stagger | 280ms ease-out | same | instant |
| Source sentence highlight | source opened | background-size 0% -> 100% | 520ms ease-out | same | full highlight |
| "You're live" check | widget first found this visit | circle then tick draw (stroke-dashoffset), panel rises | 520ms + 280ms | same | static check |
Not built, on purpose: a widget open animation (the loader must stay under its 9,728-byte budget), number count-ups and list-exit animations (Operate surfaces show state, not choreography), view-transition menu glide (needs the shell moved into a layout first).

## v19.5 About-to-leave offer settings and nudge copy button (2026-12-07)
- Settings ("What it does for shoppers"): added "When to show it" (leaving / idle 30 s / on cart page), "Which pages" (all / product pages only), an opt-in checkbox for checkout and thank-you pages, and a plain-English offer stats line ("Shown N times, code copied M times."). Same summary also appears on Studio Home once views are recorded.
- Widget nudge (`embed.js` via `src/lib/nudge.ts`): added a compact ink "Copy code" button (radius 8, "Copied" feedback) beside the honest "Code from the shop: X" message, with Escape dismiss and reduced-motion support.

## v19.4 Found by AI MCP usage count (2026-12-07)
- Added a plain-English weekly MCP request line ("AI assistants asked your shop N times this week.") inside the MCP card on Studio Found by AI (`/dashboard/[slug]/ai`), showing a calm empty line instead of a bare "0" when no requests have arrived yet.

## v19.3 Found by AI readiness and feeds (2026-12-07)
- Studio Found by AI (`/dashboard/[slug]/ai`) and the public check tool now show real check counts (`N of 9 checks passed`, no arbitrary point weights), using Phosphor `CheckCircle` (fill, accent) and `Circle` (regular, mute) icons in Studio.
- Added the Google Merchant Center RSS XML feed link (`/api/shops/<slug>/feed.xml`) under "Files Welcly keeps up to date for you" using the existing `CopyBox` pattern.

## v19 Studio, finished (2026-12-06, owner: "improve the studio, award level")
Same tokens, fonts and calm Linear-like tool; refinement, not a new look. Styles in `src/components/studio-v9.css` (scoped `.studio-app.studio-v9`, loaded by the shell).
- Icons: Phosphor (`@phosphor-icons/react`, MIT), regular weight at 16-18px in mute; the current page's icon is the fill weight in accent. Server components import from `@phosphor-icons/react/dist/ssr`. No emoji or Unicode glyphs as icons.
- Top bar 56px, sticky, translucent raised: wordmark left; right a status pill (Draft in accent tint, Live on host with the green dot, Paused, Not on your site yet), "Jump to" with a search icon and ⌘K, an icon-only light/dark switch, "Open Mae ↗" as an outlined button. The stray bot-name label is gone; Sign out and Delete account moved to the menu foot.
- Menu 240px, sticky with its own scroll: a shop switcher (monogram, name, host, up-down caret, links to all chatbots), groups Build / Listen / Ship with an icon per page, accent count badges with tabular numerals, "Create another chatbot" with a plus at the foot. Its edge and the preview column's surface run the full page height.
- Claim: a full tinted panel (accent 5% on raised, accent-tinted hairline, radius 16) with a key icon, "This chatbot is a draft.", one line of why, and the ink "Claim Mae →" button. The one-sided accent bar is gone. Sign in, when it comes from Claim, says "Keep Mae for <shop>." with the shop's chip and a "Claim Mae" button.
- Cards radius 16 with one soft two-layer shadow; section headings Geist 600 1.2rem, card headings 15.5px; Billing's "What Welcly did for you" is a 2x2 grid of figures; Leads automation guides are bordered rows.
- Empty states (Conversations, Leads): a drawn icon in a small tile, a one-line heading, what will appear and why, and the next step. Never "0".
- Focus: 2px accent outline, 2px offset, on every control. Motion: none added; only 150ms colour, background and border changes on hover and focus.
- v19.1 AI-slop pass (same day, owner: "remove AI slop"), checked against Anthropic's frontend-design and Vercel's web-design-guidelines skills: depth only where something should stand out (claim panel, shop switcher, current page, first answers); every other card is a plain hairline, no shared shadow. No cards inside cards (Home insights are columns split by hairlines) and no sparkline when there is no data. No labels above page titles (Home status shows only when paused or still reading, below the title; Embed lost "One line. Or one link."). No "A · B" strings: facts are small tags (`.studio-tag`). Arrows only on buttons, not on small links inside cards. "…" not "...". The sticky bar never covers keyboard focus (scroll-padding-top).

## v19.2 Studio pages and accessibility (2026-12-06)
- Settings: the 36 fields are grouped into five cards (Name and voice, Look, What it does for shoppers, Where messages go, Site and privacy), each with a one-line purpose; checkboxes sit beside their words; the live preview is pinned on the right. Pages without the preview rail (Settings, Embed) use up to 1240px.
- Buttons in the Studio are the compact ink button (radius 10, auto width), never a full-width pill. Bookings fields have visible labels and sit side by side (stacked on phones). Developer wording replaced ("Download your tests").
- Accessibility: axe-core (wcag2a/aa, 2.1, 2.2, best practice) on 18 public pages, the chatbot list and all 13 Studio pages in light and dark: 0 violations. Fixed on the way: inbox list roles, unlabelled booking fields, chat header and badge contrast on the shop colour, ink-on-blue pricing button, grey on stone (mute mixed 18% toward ink there), heading levels, landmarks, a hidden-but-focusable preview button. No page scrolls sideways at 390px.

## v18 The first minute, Studio, widget, speed (2026-12-03, owner asked for recommendations 2 to 6)
- First minute: the wait after pasting a site is a calm full-screen moment (`opening-counter.tsx`, `.wl` in system.css): the real address in blue, a progress bar (transform), three steps that tick from waiting to working to done, seconds so far, then the page titles. On arrival, Studio home runs the answer tests once (`first-answers.tsx`; no visitor chats, no messages used) and shows one real answer and one honest "I don't know", then "Put it on my site".
- Studio: no eyebrow labels above titles and no "counter" copy; Billing speaks to owners ("Paid plans are coming soon") instead of developers; the install page leads with the steps, then the install check, then "Someone else edits your website?" with the email-to-developer button; one heading rhythm, radius 16 cards, 10px fields, forms max 640px. New chatbots default to Welcly blue `#2D5BFF` instead of navy.
- Chat widget: the answer, then its source directly under it, then follow-up pills, then small thumbs (icons with labels, no emoji); starter questions only before the first message, without arrows; softer 18px bubbles with a tail corner; messages slide in (0.35s); header says "Mae answers from this site's pages".
- Link previews: every main page has its own card (`src/lib/og.tsx`, Cabinet Grotesk Extrabold OTF in `src/fonts`): home, pricing, grader, how, sample shop, about and the four vs pages. Light stone ground, ink headline, blue line, Chat W logo.
- About: the founder section stays hidden until the owner fills `src/content/about.ts` in their own words (never written for them).
- Speed (throttled mid-range phone, Fast 3G-like, 4x CPU, production build): homepage LCP about 1.2s, CLS 0.001; pricing and sample shop about 1.3s, CLS 0. Unused Archivo and Instrument Serif fonts removed (fonts 200 KB to 70 KB). No horizontal overflow at 360 and 390px on the 9 main pages; small inline links and the citation toggle get 24px tap height.

## v17 One system for every page (2026-12-03, owner: "still things that look AI/vibe coded")
The biggest remaining tell was inconsistency: the homepage had the new look while Pricing, Store grader, How it works, Sample shop, Sign in, About, the vs pages and the 404 still used the old wide Archivo headings, navy buttons and old nav.
- Root tokens (`globals.css :root`, names unchanged): paper `#FCFCFA`, stone `#F3F1EC`, ink `#1D1D1F`, mute `#6E6E73`, line `#E8E6E1`, raised `#FFFFFF`, accent `#2D5BFF` (hover `#2447D9`), brass now maps to the accent; display font is Cabinet Grotesk.
- `src/app/system.css` (loaded last) sets the shared chrome for every page: the v16 navigation bar (with "Start free →" on all marketing pages, `SiteHeader cta` now defaults on), the footer, ink buttons (`.btn`, `.btn-h`; secondary = outline), branded selection and focus. Headings on marketing pages are forced to Cabinet 800 / 700 with `#main:not(.dashboard-main)` so old page styles cannot make them thin or wide; Studio keeps its own type.
- 404 rewritten in Welcly's voice: a visitor asks "Where is this page?", the bubble answers "I don't know. It isn't on welcly.com, so I won't guess.", then Home, Pricing and Try the sample shop. The old "nothing behind this counter / Mae" copy and the hidden MAE easter-egg hint are gone.

## v16 Welcly's own look (2026-12-03, owner: "still looks like Apple and AI; nav too; don't copy")
Removed every Apple borrowing and AI-template tell from the homepage:
- Colour: Apple's `#0071E3` replaced by Welcly blue `#2D5BFF` (links `#2447D9`), used for highlights, links and the logo dot only. Primary buttons are ink (`#1D1D1F`, radius 10) with an arrow, not blue pills. Links end in "→", not "›".
- Type: body is Geist (no SF Pro); headings Cabinet Grotesk.
- Navigation: solid off-white bar (68px, hairline `#E8E6E1`), Cabinet wordmark at 1.375rem, links 15px medium beside the logo (not centred), plain "Sign in" and an ink "Start free →" button (`header-cta`, homepage only via `<SiteHeader cta />`). It tucks up on scroll down and returns on scroll up (Lenis direction), not under reduced motion.
- Hero: no dot grid or glow.
- Manifesto: on warm paper `#F3F1EC` in Cabinet, words darken as they are read and the key phrases ("your own words", "the page every answer came from", "it says so") get the blue highlighter sweep, like a sentence found on a page. Replaces Apple's white-on-black word reveal.
- "I don't know.": set inside a large ink chat bubble with a tail that grows on scroll; no gradient text.
- Studio: in a plain browser window ("app.welcly.com/studio"), not a MacBook.
- Cards: white sheets with a hairline border and radius 18 on the page ground (not grey radius-28 Apple tiles). Pricing: a comparison list (name, price, what you get) under an ink rule.
- Footer: off-white with the big Cabinet "Welcly" wordmark.

## v15 craft pass (2026-12-03, owner: "world class, use the best design skills, zero slop")
Audited against the installed design skills (top-design rubric, refactoring-ui, web-typography, microinteractions). Fixes:
- Display typeface: Cabinet Grotesk (Indian Type Foundry, Fontshare, ITF Free Font License, self-hosted variable woff2 in `src/fonts`, licence beside it) for every homepage heading and the header wordmark, weight 800 (h3 700), tracking -0.03em. Body stays the system font / Geist. top-design: "never system-ui for hero experiences".
- No pure black or white: page ground `#FCFCFA`, dark sections `#0B0B0C`.
- Hero headline larger (to 5.5rem) and revealed line by line from a mask (SplitText, 1.1s expo.out, 0.09s stagger); section titles reveal the same way on scroll. The headline is hidden until the reveal starts and shows itself after 1.6s if script never runs; under reduced motion it is simply there.
- Weighted smooth scroll (Lenis, lerp 0.1) on the shared GSAP clock, off under reduced motion.
- Branded text selection (blue on off-white) and softer, larger focus rings (3px, 55% blue).

## v14 "Proof, not slop" (2026-12-03, owner: "design it as if it were your own startup, zero AI slop")
- Principle: every section must show something only Welcly can show. No slogans that could sit on any AI site, no fake "live" signals, no pill eyebrows.
- Hero: the outlined pill badge becomes a plain eyebrow line; "Answering on shop websites" with a green pulse becomes "Example chats from four kinds of shops" (they are examples, so they say so).
- New "Same question. Two chatbots." after "I don't know.": a chatbot that guesses (its invented answer struck through in red, "Not on the shop's pages") beside Welcly's "I don't know" with the real line from the returns page in green.
- New "We try to make it lie." (black): the real eval results from `evals/results` (90 questions, 7 sample businesses, run 1 Dec 2026): 58 right, 28 honest "I don't know", 4 missed, 0 wrong, 0 made up, with bars that grow to their true value, and the misses explained. Update `TEST` in page.tsx after each eval run; never round up.
- Headings rewritten to say something specific: "What it does on a real shop site.", "You see what people asked.", "Ask the sample shop.", "Pricing", "Before you paste your site". Plans show "Available now" (Draft) or "Coming soon".

## Logo v13 "Chat W" (2026-12-02, chosen by the owner from six options)
- Mark: a bold W drawn in one round stroke (white, stroke 6.5 in a 64 box, points 14,19 / 22,45 / 32,27 / 42,45 / 50,19) with a blue dot (`#0071E3`, r 4.5 at 32,50) under its middle point, like the tail of a speech bubble. Tile `#1D1D1F`, radius 15 on 60x60, with a 12% white hairline so it holds on dark grounds. Inverse: ink W on white. App icon: full-bleed ink. Paths in `LOGO` (brand.tsx).
- Wordmark: "Welcly" in the system font, semibold, beside the mark.
- Favicon motion (1s, on load and tab return, off under reduced motion, never loops): the W draws itself in one stroke, then the dot pops in with a small overshoot.
- Replaces the desk bell (v8) and the page-bubble draft (PR #30, rejected).

## First screen v12 (2026-12-02, owner: "the first screen looks exactly like Apple; change only that")
- Replaces the centred "Welcly" + tagline + blue pill. Everything below (scroll story, tiles, I don't know, laptop, demo, plans) is unchanged.
- Split layout, left-aligned: a small outlined badge ("For Shopify, Wix, Squarespace, WordPress and any website"), H1 "Your website, answering every customer." (700, -0.045em) with "answering" in blue and a blue highlighter that sweeps in under it, sub line, the URL field right in the hero, "Free to start, no card. Try the sample shop ›".
- Right: "Answering on shop websites" with a live stack of conversations (`hero-live.tsx`) from a café, a salon, a boutique and a clinic. The newest types its question, shows typing dots, streams its answer and its source; older cards slide back (translateY -34/-64px, scale 0.94/0.88, opacity 0.7/0.4, 0.7s). The clinic's answer is an honest "I don't know" with an email field. Runs only on screen; still under reduced motion.
- Background: a faint dot grid (22px) with a soft blue glow behind the stack, fading out at the bottom.

## Version 11 changes (2026-12-02, Apple-style, chosen by the owner)
The owner asked to drop the Vercel/Linear look and make the homepage "like Apple, animation and everything". v11 follows apple.com product pages.
- Homepage tokens (scoped to `.ap` in `src/app/apple.css`): white `#FFFFFF`, light grey `#F5F5F7`, text `#1D1D1F`, secondary `#6E6E73`, hairline `#D2D2D7`, action blue `#0071E3` (links `#0066CC`), black `#000` for the manifesto and one tile. Font: the system stack (SF Pro on Apple devices), Geist elsewhere. Tiles and plan cards use radius 28, buttons are pills. No purple: the only gradient text is blue (`#0071E3` to `#42A1FF`) on "1 min" and grey on "I don't know.".
- Structure: thin translucent nav; hero "Welcly" + "The shop chatbot that only says what your website says." + blue pill + "Try the sample shop ›" + a CSS-drawn phone with the chatbot; black manifesto that lights up word by word; "Get the highlights." tile grid; "I don't know." growing to fill the screen; Studio in a CSS laptop; "Try it yourself." demo; "Paste your website. That's the whole setup."; "Which plan is right for you?"; "Questions? Answers."; light Apple-style footer.

### Motion Spec Table (v11)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Hero title, tagline, buttons | load | opacity 0 -> 1, y 24 -> 0, 0.1s stagger | 1s expo-out curve | same | static |
| Hero phone | load, then scroll | rise in (1.4s, delay 0.3s); scale 1.12 -> 0.9, yPercent 10 -> 0 | scrub 0.6 over the hero | scale 1 -> 0.94 | static |
| Manifesto words | pinned scroll | opacity 0.16 -> 1 in reading order | scrub 0.5, +=160% | +=120% | all lit, no pin |
| "I don't know." | pinned scroll | scale 0.42 -> 1, opacity 0.3 -> 1 | scrub 0.5, +=90% | same | full size, no pin |
| Laptop | scroll | scale 0.82 -> 1, yPercent 6 -> 0 | scrub 0.6, top 80% to top 10% | same | static |
| Questions + | open | rotate 45deg | 0.25s | same | instant |

### v11.1 (2026-12-02, owner: "too much white space; more scrollytelling; animate every card")
- Spacing tightened: sections 88px (64px on phones), pinned screens 82 to 88svh, tiles min 280px.
- Scroll story (`.ap-story`): the phone pins beside four captions; scrolling plays the chat in order (question, typing dots, answer, source link pulse, second question, "I don't know", email field). Captions light up in turn (desktop: earlier ones dim to 0.28; phones: one caption at a time above the phone). +=280% desktop, +=220% phones.
- Every tile has its own entrance on scroll (once, top 85%): tile rises (y 48, scale 0.96, 1s expo.out, staggered 0.08s per column), then: source tile bubbles pop in with back.out and the source fades up; the "60 sec" tile counts 0 to 60 while a blue bar fills (1.6s); the pages and missed-questions tiles slide rows in (0.12s stagger), pop the In/Out pills and count the totals up; the language tile pops its greetings, which then drift gently (sine, yoyo). Tiles lift 6px on hover (fine pointer).
- Section titles and ledes rise in once (y 32, 1s expo.out); plans rise in with 0.1s stagger; the laptop also tilts from rotateX 14deg to flat.
- v11.2 (owner: "only one card is animated"): after its entrance, every tile runs a gentle loop while on screen (paused off screen via ScrollTrigger): the source tile replays its two bubbles and pulses the source; the 60 sec tile refills the bar and recounts; the pages tile runs a checking wave down the rows (In pulses, Out shakes); the language tile lights one greeting at a time in blue; the missed-questions tile ticks its counts up (6, 7, 8, 9) and settles back. Off under reduced motion.
- v11.3 (owner: "real time animation, in each card something happens"): the tile loops are replaced by live mini demos in `live-tiles.tsx`, each running only while on screen (IntersectionObserver) and showing a finished still under reduced motion: a visitor types a question, typing dots, the answer streams word by word, then its source (three questions in turn); a setup clock 0:00 to 1:00 with a filling bar and a log line ("Found 31 public pages" ... "Live on northbank.coffee"); a crawl feed where pages arrive, spin "Reading" and resolve to Read / Needs a login / Not your site / Left out by you; visitors write in Español, Français, Deutsch, Italiano and get answers in the same language; an inbox where counts go up, a new question arrives, the top one is answered once ("Writing answer", "Answered") and clears. New rows use a 0.45s rise; counts bump with a spring.

## Version 10 changes (2026-12-02, dark minimal, chosen by the owner)
The owner rejected v9 (film) and chose "dark and minimal tech, like Linear, Vercel or Raycast", while saying the old colours were too dark (the navy, cream and brass). v10 uses a neutral near-black and one bright blue. No photos, no film, no serif on the homepage.
- Homepage tokens (scoped to `.dk` in `src/app/dark.css`): bg `#08090A`, surface `#0F1012`, surface 2 `#16171A`, hairline `rgba(255,255,255,0.08)` / `0.14`, text `#F4F5F6`, mute `#8B9099`, accent `#6E8BFF` (a lighter Welcly blue that reads on black). Primary buttons are near-white with dark text. A soft blue radial light sits above the hero and the closing band.
- Hero: centred pill (sample shop), headline "The chatbot that only says what your website says." with a white-to-grey text gradient, sub, URL field, then the real Studio (dark mode screenshot) tilted back 22deg and flattening as you scroll, fading into the page.
- Then: platforms row, a bento grid of five cards with small product UI and a pointer spotlight, the sample-shop demo on a dark stage, a Studio split with a screenshot, pricing cards (Pro outlined in blue), questions, closing "Paste your website."
- Studio dark mode now uses the same neutral near-black (`#0B0C0E` / `#141518` / `#25272C`, accent `#6E8BFF`) instead of navy, and Studio titles are Geist 600 (no serif).

### Motion Spec Table (v10)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Hero pill, h1, sub, field | load | opacity 0 -> 1, y 16 -> 0, 0.08s stagger | 0.9s expo-out curve | same | static |
| Hero Studio shot | load, then scroll | rise in (1.2s, delay 0.3s); rotateX 22deg -> 0, scale 0.94 -> 1 | scrub 0.6, top 85% to top 15% | flat, rise only | flat, static |
| Card spotlight | pointer move (fine pointer) | circle follows pointer (transform), fades in | 0.35s opacity | off | off |
| Card border, pill, field focus | hover/focus | border brightens | 0.25s | same | instant |
| Demo, questions + | as v8 | | | | |

## Version 9 changes (2026-12-02, "After hours", requested by the owner)
The owner rejected v8's book style as too plain. v9 keeps v8's logo, demo and Studio work but replaces the homepage with a dark, cinematic, product-first page, using the method from the owner's reference video (a start frame and an end frame with camera motion between, played by scroll) built from free stock film instead of paid AI video.
- Film hero (`cine/film-hero.tsx`): a real street at night (Pexels 3542109, free licence, credits in `public/photos/CREDITS.md`), silent, 1920x1080 at 2.6 Mbps for desktop and 854x480 for phones, poster frame first, played only while on screen. Headline: "Your shop closes at six. Your website doesn’t." Scrolling pins the film, pushes the camera in, lifts the headline away and brings a chat answering a visitor at 11:04 pm into focus (one answer with its source page, one honest "I don't know").
- Page: steps + URL field (ink), the sample-shop demo (paper), "No page, no answer." (ink), real Studio screenshots (`public/studio/v8-*.jpg`), shop photos, prices and questions (paper), closing over the film poster: "Leave the lights on."
- Type on the homepage: Geist only, 600, letter-spacing -0.04em to -0.055em on display. No serif, no book furniture.
- Header is transparent over the film and scrolls away; footer is ink on this page.

### Motion Spec Table (v9)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Headline lines | load | masked rise, yPercent 110 -> 0 | 1.1s expo.out, 0.09s stagger | same | static |
| Sub + buttons | load | opacity 0 -> 1, y 16 -> 0 | 0.9s expo.out, delay 0.55 | same | static |
| Film camera | pinned scroll | scale 1.06 -> 1.42, x +6%, y -2% | scrub 0.8, +=160% | +=110% | no pin, poster still |
| Headline out | pinned scroll | y -18%, opacity -> 0 | scrub | same | stays |
| Dim layer | pinned scroll | opacity 0 -> 0.72 | scrub | same | none |
| Chat in | pinned scroll | y 96 -> 0, scale 0.94 -> 1, opacity -> 1, then messages stagger | scrub | same | shown below headline |
| Demo, buttons, questions + | as v8 | | | | |

## Version 8 changes (2026-12-02, "The shop manual", requested by the owner)
The owner rejected v6/v7: no homemade 3D objects and no quotation marks anywhere. v8 follows the owner's Awwwards playbook ("lead with the product, not effects; one signature interaction") and the book structure of Shopify Editions Winter '26 (title page, contents with Roman numerals and dotted leaders, chapter openers).
- Title page (hero): serif headline + URL field on the left; on the right the product itself: a sample shop page (Northbank Coffee) with the Welcly chatbot on it. Visitors click a question; the exact sentence on the page is highlighted in brass and the answer appears with its source. "Gift cards?" has no sentence, so it says "I don't know" and asks for an email. This is the one signature moment (`counter-demo.tsx`).
- Contents: chapters I to VI, italic Roman numerals in cobalt, dotted leaders, each links to its chapter.
- Chapters: huge italic numeral, serif title, lead paragraph with a serif drop cap, and a small real-looking piece of the product. Layout alternates sides (II, IV, VI flip). Grounds: paper, stone, ink (IV).
- Real photography strip (Unsplash, credits in `public/photos/CREDITS.md`), lightly desaturated. Price list and Notes (FAQ) as book pages with leaders.
- Type on the homepage: Instrument Serif for every heading (and the footer wordmark), Geist for UI and body. Archivo stays only on inner pages until they are redone.
- Logo: a brass desk bell on the cobalt tile (tap it and someone answers). Paths in `BELL` (brand.tsx). Favicon motion: the button presses, the dome rocks with a damped swing (0.9s), on load and on tab return, off under reduced motion, never loops.
- Studio: page titles and card titles in the serif, all sidebar links visible (fixed a bug that hid every label except the current page), a "Needs you" list of missed questions grouped by wording at the top of Home once setup is done or when there are missed questions.
- Removed: `fold-hero`, `quote-scene`, `quote-bookend`, `home-motion`, `fold.css` and the other unused v5 to v7 homepage parts.

### Motion Spec Table (v8)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Hero H1 | mount + fonts.ready | masked lines rise | 0.9s, 0.08s stagger, expo.out | same | static |
| Demo message | step change (click, or first view) | opacity 0 -> 1, y 10 -> 0 | 0.5s power3.out | same | instant |
| Demo highlight | answer shown | brass underlay sweeps along the sentence (background-size, paint only on 2 lines) | 0.7s expo-out curve | same | instant |
| Contents row | hover | "Read" moves 4px left, title turns cobalt | 0.25s expo-out curve | none | colour only |
| Notes + | open | rotate 45deg | 0.25s | same | instant |
| Favicon bell | load, tab return | press 3px, damped rock ±11deg | 0.9s | same | off |
No pinned scroll stage, no WebGL, no fade-up on sections.

## Version 7 changes (2026-12-01, "It quotes you", chosen by the owner)
Concept: Welcly never invents; it quotes the shop's own pages. The brand object is a pair of sculpted quotation marks, the opening mark in cobalt glaze and the closing mark in brass, lit on ink. It replaces v6's paper sheets in the hero, the pinned story and the closing band (`quote-scene.ts`). The paper card system from v6 stays.
- Pinned story: a visitor asks, the marks turn to face you and open, the exact sentence appears word by word between them with its source page, then lifts into the chat. For a question no page answers, the marks close on nothing and the clerk says "I don't know".
- Desktop hangs the marks either side of the line; mobile stacks them as a pull quote.
- Logo: the cobalt tile (radius 17/64) with the brass closing quote (two commas, the same outline as the 3D marks, `QUOTE_COMMA` in brand.tsx). It replaces the brass "C" swoosh. The app icon is full-bleed cobalt.
- Animated favicon (`favicon-motion.tsx`): the two commas pop in one after the other (0.7s, easeOutBack) on load and when the tab becomes visible again, using canvas frames because Chrome cannot animate SVG favicons, then the SVG is restored. Off under reduced motion; never loops.
- The homepage embed code block is removed. The footer wordmark fills the content width (30cqi, static weight).

## Version 6 changes (2026-12-01, "Made of your pages", approved by the owner)
Concept: Welcly only answers from a shop's own pages, so the hero object *is* those pages: real sample-shop pages (Shipping, FAQ, a product) as a sculpture of lit paper sheets on ink. Motion verb: fold and settle like paper. Tokens unchanged from v5.
- Hero: Three.js paper sculpture (`paper-scene.ts`, lazy-loaded, DPR max 1.5 / 1.25 mobile, paused off screen), one warm key light + cool rim, real canvas-drawn page text.
- Signature: "The Fold", one pinned stage driven by a single scroll progress value (`fold-hero.tsx`). The pages unfold, the Shipping page comes forward, its sentence highlights in brass and lifts into the chat with its source, then an unknown question turns the pages to their blank backs and the clerk says "I don't know" and takes an email.
- Paper system: homepage cards (pricing, "With Welcly") are sheets from the same stack: raised paper + grain, hairline, soft shadow, radius 12. Primary card hover lifts 6px and folds its top-right corner back (0.35s, fine pointer only, off under reduced motion). A 4% grain overlay sits over the whole homepage.
- Closing band: the paper sculpture returns at rest (desktop, lazy, off screen = paused).
- Without JS / reduced motion: a static hero (one rendered frame) and the full story as a normal list + finished chat.

### Motion Spec Table (v6, approved)
| Element | Trigger | From -> To | Duration / Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|
| Hero H1 | Mount | masked lines rise | 0.9s, 0.08s stagger, expo.out | same | static |
| Paper sculpture | idle + pointer | sway ±2°, light drift, tilt <= 6° | gsap.ticker, damped | idle only | one still frame |
| The Fold | pinned ScrollTrigger | fan -> arc -> page forward -> sentence lifts -> blank backs | scrub 0.6, +=300% | +=190%, 5 sheets | static list + finished chat |
| Header | scroll | solid after the stage | 0.5s power3.out | same | static |
| Primary button | hover / press | lift 1px / press 0.98 | 0.25s power3.out | press only | color only |

## Version 5 changes (2026-11-30, Museum-Editorial Awwwards Redesign, requested by owner)
Inspired by the restraint, chiaroscuro atmosphere, and printed-paper craft of Shopify Editions Winter '26 ("The Ren[ai]ssance Edition"):
- **Zero custom cursor**: Native cursor everywhere. Removed `.welcly-cursor` completely.
- **Zero developer-stats clutter on marketing pages**: Removed `100% / 0.0% / < 60s` proof strips, `ScrambleText` glitch effects, and raw `curl` REST API tabs from `/` (developer API reference stays cleanly at `/docs/api`).
- **Bespoke museum-grade chiaroscuro photography (`public/art/`)**: Replaced crude procedural 3D boxes with bespoke studio-lit editorial still-lifes (`hero-counter.jpg`, `studio-vessel.jpg`, `chapter-craft.jpg`) with subtle GSAP scroll parallax and painterly backdrop frames behind live UI previews.
- **Layered Warm Paper & Chiaroscuro Palette**: Warm Alabaster `#F4F3EE` (`--paper`), Warm Stone Parchment `#E6E4DC` (`--stone`), Deep Chiaroscuro Ink `#0E1224` (`--ink`), Raised Ivory `#FAF9F5` (`--raised`), Muted Slate `#5A5D6E` (`--mute`), Hairline `#D8D5CB` (`--line`), Surgical Cobalt Enamel `#2438A8` (`--accent`), Brushed Brass `#D9A83B` (`--brass`).
- **Editorial Typography Pairing**: Tight `Archivo` variable grotesque (`--display`) paired with classical `Instrument Serif` regular & italic (`--serif`) for poetic emphasis and manifesto statements, plus `Geist` (`--body`) for clean UI legibility.

## Version 4 changes (2026-11-30, Awwwards + Three.js 3D + tightened rhythm, requested by owner)
Direction B, "The Porcelain & Brass Shop Counter — where every store page becomes a tangible, source-verified 3D artifact." Supersedes v3's no-WebGL rule per the owner's explicit request for real Three.js 3D objects, GSAP 3.15 choreography, and elimination of dead vertical voids:
- Asymmetric 12-column split Hero (7 cols editorial typography + URL input / 5 cols interactive Three.js monolith with orbiting verified source plaques, studio IBL lighting, pointer tilt, click-drag spin, and scroll-coupled yaw).
- Preserves exact tokens: porcelain `#F1F2F4`, ink `#121733`, mute `#565C75`, line `#D8DBE3`, raised `#FFFFFF`, enamel `#2438A8` (`#1B2C86`), brass `#E3B341`.
- Tightened architectural vertical rhythm: removed `min-height: 100svh` from content bands and excessive `128px`/`192px` vertical padding (`56px–88px` desktop bands, `40px–56px` mobile), centered on `1240px` (`/`), `1080px` (inner pages).
- Zero AI-slop tells: removed pill eyebrows, tracked ALL-CAPS kickers, and middle-dot meta strings; native cursor always remains visible (desktop-only additive translucent ring).

### Motion Spec Table
| Element | Trigger | From -> To | Duration | Ease | Mobile | Reduced Motion |
|---|---|---|---|---|---|---|
| `[data-split]` Hero H1 | Mount + `fonts.ready` | `yPercent: 105 -> 0` (masked lines) | `0.9s` (`0.08s` stagger) | `expo.out` | Same | Static instant |
| `.hero-3d-shell` Monolith | Pointer + Drag + Scroll | Damped pitch/yaw + floating plaques | `gsap.ticker` (`lagSmoothing(0)`) | Damped lerp | Pan-y touch drag | Static 1-frame render |
| `[data-scramble]` Metrics | `IntersectionObserver` | Scrambled glyphs -> final KPI | `0.75s` | `none` | Same | Static instant |
| `.ph-story` Cinema | Pinned `ScrollTrigger` | 5-beat chat flow -> dock in storefront | Scrub `0.6` (`+=260%`) | `none` | Non-pinned 1-shot | Complete end state |
| `.statement` Words | Scrubbed `ScrollTrigger` | `opacity: 0.16 -> 1` | Scrub `true` | `none` | Same | Full `opacity: 1` |
| `.footer-word` Variable Type | Scroll ratio on ticker | `"wght" 540..720, "wdth" 102..122` | Scroll-driven | `linear` | Subtle weight shift | Static `wght 640` |
| `.shots-frame` Reveal | `IntersectionObserver` | `clipPath inset(8% 0 0 0)` -> `0%` | `0.9s` | `expo.out` | Same | Static instant |

## Version 3 changes (2026-11-22, approved by the owner)
Direction A, "the product is the hero". The counter room, the laptop and the enamel hub are gone. The hero is one real chat window that tells the story as you scroll (docs/motion-spec-v5.md).
- Most sections are white (`--raised`), alternating with porcelain. One ink section carries the product story; the closing band stays ink.
- Enamel is for buttons, links and focus only. No enamel panels, cards, pills or page backgrounds.
- Brass is no longer used on the marketing site.
- The signature moment is the pinned conversation, not a 3D scene. No WebGL on the marketing site.

## Idea
The shop counter, the moment a customer asks. Material vocabulary from real shopfronts: enamel signs, brass fittings, porcelain tiles, window light.

## Tokens
- Porcelain `#F1F2F4` — page ground
- Ink `#121733` — text, dark grounds (a navy-black, never a neutral #111)
- Mute `#565C75` — secondary text (5.9:1 on porcelain)
- Line `#D8DBE3` — hairlines
- Raised `#FFFFFF` — surfaces
- Enamel `#2438A8` (hover `#1B2C86`) — the brand and every primary action (8.6:1 on white)
- Brass `#E3B341` — highlight on ink or enamel only; on light grounds only as a fill under ink text
- CSS names: `--paper` (porcelain), `--ink`, `--mute`, `--line`, `--raised`, `--accent` (enamel), `--accent-hover`, `--brass`

## Type
- Display: Archivo variable, width 118, weight 620, sentence case, letter-spacing -0.035em. Hero `clamp(3.4rem, 7.4vw, 7.6rem)`, line-height 0.92.
- Headings `clamp(2rem, 4vw, 3.75rem)`, line-height 1.
- UI/body: Geist. Body 1rem–1.125rem, line-height 1.5.
- No all-caps labels, no single italic or coloured word inside a headline, no middle-dot meta strings, no arrows appended to every button.

## Layout
- Grid: 12 columns desktop, 4 mobile; gutter 24 / 16; margin `clamp(16px, 4vw, 64px)`; equal left and right edges.
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192 only.
- Radius: 8 for controls, 12 for surfaces, 999 for pills. Nothing else.
- One idea per screen. Numbers only on real sequences (the four-step story).

## Voice
Never write “AI-powered,” “revolutionary,” or emoji in product copy. No invented reviews, logos or metrics. Examples are marked as examples.
Do write: “Paste your website.” “It answers from your pages.” “If it does not know, it says so.”

## Motion
- expo.out for reveals, power4.inOut for transitions, power3.out for UI, none for scrub
- Durations: micro 0.25s, ui 0.5s, reveal 0.9–1.2s, page 1.0–1.4s
- One signature scene (the counter room, scroll-driven). Elsewhere: the hero entrance, one statement moment, hover and press feedback. Do not fade-up every section.
- Lenis `{ lerp: 0.1 }` on gsap.ticker; never under reduced motion
- Animate transform and opacity only
- Touch: no custom cursor, no magnetic buttons, no hover-only content
