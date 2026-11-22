# Welcly design research

Direction for the redesign: Welcly is a no-code AI chatbot builder for shops. Mae is the chatbot. The page should feel like a quiet shop tool with one cinematic scroll, not a generic SaaS template.

## What we studied

### Shopify Editions, Winter 2026

[shopify.com/editions/winter2026](https://www.shopify.com/editions/winter2026) — Awwwards SOTD and SOTM (February 2026), about 7.92/10. The FWA and The One Show wrote it up as “The Renaissance Edition.” A teardown and a long essay ([rickcreates.com](https://rickcreates.com/r/2026-02-09-the-renaissance-edition), [design-teardowns](https://github.com/YunyueLi/design-teardowns/blob/main/teardowns/shopify-editions/teardown.html)) match the attached “Not your standard hub” frame.

How that scene works, and what we take from it:

- One full-screen WebGL canvas sits behind the copy. Text, buttons, and the Roman chapter index are HTML, not textures.
- Twelve chapters are separate React Three Fiber scenes. Only the current chapter and its neighbors mount. Hovering a chapter in the contents preloads it.
- Motion is keyframed (Theatre.js, exported JSON) and scrubbed by scroll. Lenis smooths the scroll. The Retail hall’s camera path was animated in Blender; the page only maps scroll progress onto that playhead.
- The hall itself is not a heavy mesh city. A painted panorama wraps a cylinder (about 2048px), with a dome texture and an outer cylinder for the view through the arches. The POS Hub is a real model (`pos.glb`) that floats, turns, and ends up on the marble counter — the “plugs in” moment.
- Lighting is a two-tone setup (warm key, cool fill) plus a studio environment and a restrained bloom. Quality scales with `detect-gpu`.
- Type: a left rail of Roman numerals (I–XII) beside a serif display headline and a grotesk body. The product name sits in the painting; the interface stays flat and readable.
- We do **not** copy the oil-painting hall, the Shopify bag, or their models. Welcly’s room is paper, ink, and moss, drawn in code.

### Other Awwwards references (AI / SaaS, 2026)

- **Oryzo AI** (Lusion, SOTD ~7.86): Three.js and GSAP, WebGL sketches, a 3D-to-2D-to-3D transition. Proof that a product site can be cinematic if the 3D is one idea, not decoration on every section.
- **Inkwell** (~7.61): an “intelligence layer” told as a scroll story, with a 3D transition and quiet microinteractions. Palette is almost two colors.
- **Razorpay Sprint 26** (~7.42): a changelog of 100+ updates, each a scroll or click beat, Three.js. Useful as a warning: Welcly has four product beats, not a hundred.
- **Arago** (~7.41): dark, single-page, parallax 3D for an AI computer. Too cold for a shop.
- **Flim** (~7.26): near-monochrome (`#F5F5F5` / `#141414`), GSAP storytelling. Close to Welcly’s paper/ink pair.

Shared lesson: winners pick one scroll idea, keep type enormous, and leave the rest of the page calm. Developer scores punish heavy pages, so the canvas has to be lazy, capped, and optional.

### Chatbase, Fin, Linear, Vercel, Framer

- **Chatbase** ([chatbase.co](https://www.chatbase.co/)): “build, test, deploy, optimize,” numbered 01–04, product UI in the hero, magenta and blue panels, isometric agent cubes. Clear for a general agent builder. Welcly should not borrow the cube-and-magenta look. Steal only the lifecycle: paste, watch Mae learn, put her on the site, read what she missed.
- **Intercom Fin** (fin.ai): a long numbered argument (“22 reasons”), serif display (Serrif) with a grotesk (Saans), one orange 3D ribbon. The number is the navigation. Welcly’s chapters are six, not twenty-two, and the accent stays moss.
- **Linear**: dense product UI, almost no marketing chrome, hairline borders, one accent. The Studio should feel like this — a tool, not a second landing page.
- **Vercel**: black/white, product screenshot as the hero object, type doing the work. Confirms that a restrained palette can still feel expensive.
- **Framer**: marketing sites that are the product. Welcly’s Studio preview should be the same widget a visitor gets.

## Icons, models, type

- **Icons.** Phosphor and Lucide are excellent and overused. A full set would make Studio look like a template. Welcly keeps a few custom strokes (the existing arrow and mark) and words for navigation. No emoji, no gradient blobs.
- **3D assets.** Spline and Sketchfab are fast to art-direct and slow to keep original. Poly Haven is the right source for HDRIs and CC0 textures if we need them later. This scene uses none of them: the room, page, orb, laptop, and cards are procedural geometry and canvas textures, so nothing is licensed from a marketplace and the payload stays one library (`three`).
- **Type.** Keep Newsreader for display and Inter for UI. That is already the serif + grotesk mix Editions uses, in Welcly’s own faces. No new font files.

## Second pass — why the first redesign still looked like the old site

The first pass kept Newsreader and Inter, the paper page, the split hero, and a scene of flat boxes. At a glance it was the same product with a new section. This pass changes the first screen:

- **Type.** Instrument Serif (roman and italic) at a much larger editorial scale, with Geist for UI. The italic line is part of the headline, not a caption under it.
- **Hero.** Full-bleed ink (`#101412`) with paper type. The old page was a light split: headline left, carousel right. That composition is gone.
- **Nav.** A 72px bar: serif wordmark, numbered links, a pill for Studio. The old header was a tall wordmark with a bottom rule.
- **Scene.** One pinned WebGL shot. A lit page (“Do you ship to Canada?”) folds apart, a transmission glass orb with a moss core forms, and the orb docks into an aluminum laptop on a stone plinth. Lighting is image-based (a room environment), with a shadow-mapped key, a cool rim, and soft contact on the floor. The arched paper counter is gone.
- **Below the fold.** Three numbered beats, an ink “will not pretend” section, a price line, and an FAQ set as a two-column editorial, then a viewport-scale wordmark.
- **Studio.** Ink rail and header, paper canvas with a large radius, chat panel with an ink header. Dashboard motion stays quiet; the page wipe and cursor are shared.

Reduced motion and viewports under 901px still skip WebGL and the pin. The native cursor stays visible until the custom ring has been measured on screen, including Studio.

## Chosen direction

**“The page becomes Mae, then docks.”**

One pinned scroll, desktop only:

1. A public page (the line on it is “Do you ship to Canada?”) floats in a paper room drawn with ink arches.
2. The page splits. Fragments fold into a moss-lit orb — Mae.
3. The orb travels onto a laptop on the counter and becomes the chat widget. This is Welcly’s version of the POS Hub plugging in.
4. Three small objects settle beside it: a booking card, a missed-question slip, a lead.

The canvas is `aria-hidden`. The same story is in HTML. Reduced motion and viewports under 901px get a still composition and the six lines, with no pin and no WebGL. The renderer caps pixel ratio at 1.5, skips postprocessing, and is loaded with `next/dynamic` only when the scene will actually run.

Color stays the existing tokens: paper `#F3F5F2`, ink `#202820`, mute `#5C655D`, line `#D5DAD4`, moss `#3C5946`. Motion stays on GSAP ScrollTrigger scrubbed through the Lenis ticker already on the marketing site. Dashboard motion stays quiet.

The product around that scene is the Studio: the same routes as today (preview, knowledge, bookings, conversations, leads, embed, settings), grouped as Build / Listen / Ship, with the widget preview still the thing you are making.

## Third pass — award redesign (2026-11-18, branch `design/award-redesign`)

Sources checked this pass: Awwwards SOTD listings (latest found: Illoca by Unseen Studio, Sep 2026), the Codrops write-up of Trionn (GSAP + Three.js + Lenis), Utsubo's "Best Three.js websites of 2026", Lapa's 3D category, SiteGPT's homepage and third-party SiteGPT guides, plus the Chatbase / Fin / Linear / Vercel / Stripe / Framer notes above.

### What competitors do, and the gap

- **Chatbase**: product screenshot hero, magenta/blue panels, numbered lifecycle. Clear, but every section is a static card.
- **SiteGPT**: plain SaaS template — logo strip, feature grid with icons, pricing table from about $39 to $259. Nothing moves with intent. No sense of a specific shop.
- **Fin**: the strongest of the three (big serif, one 3D ribbon), but it sells to support teams, not to a shop owner.
- Gap Welcly can own: none of them *show the product working* as you scroll. They show a still widget. Welcly's signature is the real loop — paste, read, answer, lead — performed on screen in product UI, with a single honest 3D object above it.

### Patterns worth using (and how we use them)

| Pattern | Seen at | Welcly use |
| --- | --- | --- |
| One hero 3D object, pointer + scroll reactive | Oryzo (Lusion), Shopify Editions | A glass counter mark: moss core, paper "pages" orbiting it. Pointer tilts it, scroll turns it and lifts it out of frame. One object, no scene sprawl. |
| Pinned scroll story with a scrubbed timeline | Trionn, Imageworks template, Editions | Four chapters in real product UI: URL typed → pages ticked off → answer with source → lead + booking land in the inbox. |
| SplitText masked line reveal | Fin, most SOTDs | Hero headline and section headings, lines mask from yPercent 110. |
| Flip layout transitions | Framer, Rauno-style demos | Chatbot switcher (three chatbots, one shop) and the settings playground: the widget preview re-lays out with Flip when name/tone/colour change. |
| Magnetic primary buttons, fine pointer only | Rauno, many SOTDs | Hero CTA + pricing CTAs. Off on touch and reduced motion. |
| Lenis smooth scroll on the gsap ticker | Trionn, Editions | Kept from the current site; marketing only; never under reduced motion. |
| Product UI as the hero object | Linear, Vercel, Framer | The story panels are real widget/inbox UI, not illustrations. |

### What we refuse

Purple gradients, isometric cubes, sparkle/robot icons, "AI-powered", fake logo walls, fake metrics, fake testimonials. Off-system ink (`#101412`) and cream (`#f4f1ea`) from PR #14 are not used on the new homepage: only paper / ink / mute / line / raised / accent.

### Performance budget

Hero canvas: one renderer, DPR cap 1.5, ~2k triangles, paused when off-screen (IntersectionObserver) and when the tab is hidden, loaded with `next/dynamic` only on fine-pointer desktop without reduced motion. Mobile gets a CSS still of the same object.

## Fourth pass — from scratch (2026-11-19)

The owner rejected the moss palette and the orb-with-orbiting-pages object, and asked for something closer to the Shopify Editions scene where the POS Hub flies in and docks on the counter. Everything below the fold was rebuilt with more to read.

### Award winners studied
- **Awwwards Site of the Year**: Lando Norris by OFF+BRAND (2025; three.js helmet with depth maps and custom shaders, cursor-reactive overlays, transforms only), Igloo Inc (2024), Lusion v3 (2023). Hall of fame back to 2011 (KPR, Pioneer, Nomadic Tribe).
- **Sites of the Month 2026**: Bruno Simon's portfolio (Jan, a drivable 3D world), Shopify Renaissance Edition (Feb), GQ × AP Extraordinary Lab by Immersive Garden, Oryzo AI by Lusion (Apr), Floema by Bürocratik, Son Daven and ERA Residence by The First The Last, Lama Lama, Why Zero, Santioni Spirits by Active Theory (Oct).
- Shared stack across the technical winners: three.js (often React Three Fiber), GSAP ScrollTrigger scrubbing a timeline or keyframed camera, Lenis, HTML type over one full-screen canvas, real lighting (environment map + one shadowed key light) instead of flat colours, and a single object that does something on scroll.

### Design skills read (cloned to scratch, read only, nothing installed or run)
- `anthropics/skills` → `frontend-design`: ground the design in the subject's own materials; one bold element, everything else quiet. It names the tells generated pages share: cream `#F4F1EA` + serif + terracotta, near-black + one acid accent, ALL-CAPS eyebrow labels, `A · B · C` meta strings, `→` on every link, 01/02/03 on things that are not sequences, one italic word in a headline. The previous Welcly pass had most of these. All are removed.
- `Leonxlnx/taste-skill` (2.5): one section per screen, equal edges, real product UI as live HTML, one effect and one or two "moments" a page, hover lift 2px and press on click, no card that moves just because the page scrolled, shader scenes only on tech pages (Welcly is software, so one is allowed).
- `nextlevelbuilder/ui-ux-pro-max-skill`: its database recommends "Neutral + AI purple #6366F1" for chatbot platforms — exactly the default to avoid.

### Competitors
Chatbase (magenta/blue cards, isometric cubes), SiteGPT (template feature grid), Tidio (bright blue SaaS kit, aimed at Shopify stores), Botpress and Voiceflow (developer canvases), Intercom Fin (serif + one orange ribbon, enterprise). None of them shows the product answering a real shop question inside a lit, physical scene. None speaks in a shop's own vocabulary.

### Direction: "The counter, at opening time"
- Palette from enamel shop signs: porcelain, ink navy, enamel blue, brass. Not purple, not cream, not green.
- Type: Archivo expanded (shop-sign width) in sentence case + Geist.
- Signature: a sunlit shop room drawn in three.js. Window light throws mullion shadows across the wall. A laptop on the counter shows the shop's site. Scroll: the URL is pasted, the pages are read, then the Welcly hub — an enamel tile with a brass mark — drops in, turns and docks on the laptop, the screen becomes the chat, and a lead, a booking and a missed question rise out of it.
- After the scene: real questions by shop type (marked as examples), how an answer is made, features, the settings playground, the Studio, install, what it will not do, pricing, FAQ.

## Fifth pass — more skills, a new mark, more 3D (2026-11-19)

### Repos read this pass (cloned to scratch, read only; nothing installed or run)
| Repo | What we took |
| --- | --- |
| `greensock/gsap-skills` (official) | ScrollTrigger `containerAnimation` for the pinned horizontal feature gallery, `batch()` for staggers, `quickTo()` for pointer-follow buttons, `ScrollTrigger.sort()` + `refresh()` after a late pin, transforms only. |
| `devmartinese/awwwards-animations-skill` | Pattern catalogue (masked line reveals, parallax, image reveal, magnetic buttons) and its "one idea per section" rule. |
| `cloudai-x/threejs-skills` | Performance: measure `renderer.info`, dispose geometry/material/texture on unmount, keep few live contexts. Basis for the on-demand 3D hub. |
| `freshtechbro/claudedesignskills`, `mrgoonie/claudekit-skills`, `deveshpunjabi/3d-website-skill` | Three.js product-object patterns: object + soft contact shadow + environment lighting; pointer tilt; scroll-linked rotation. |
| `neonwatty/logo-designer-skill`, `rknall/claude-skills` (svg-logo-designer), `rampstackco/claude-skills` (brand-identity) | Logo process: several concepts side by side, test at 16–32 px and on dark, one mark used everywhere (header, favicon, app icon, share image). |
| `Owl-Listener/designer-skills` | Design-ops checklists (states, contrast, focus) used for the Studio dark mode review. |
| Earlier: `anthropics/skills` frontend-design, `Leonxlnx/taste-skill`, `nextlevelbuilder/ui-ux-pro-max-skill` | Anti-template rules, one effect + moments, no purple for chatbot products. |

### New mark
Four concepts were drawn (hub, service bell, W monogram, open door). Chosen: **the hub** — the enamel tile with an open brass speech ring and dot, the same object that docks on the laptop in the 3D scene, so the logo and the hero are one idea. Files: `public/brand/welcly-mark.svg`, `welcly-app-icon.svg` (+ PNGs), `src/app/icon.svg`, inline `LogoMark` in `components/brand.tsx`.

### More 3D, without the memory cost
`components/three/hub-3d.tsx` mounts a small WebGL hub only while its slot is near the viewport and destroys the context when it leaves (at most two live at once beside the scene). Used on the pricing cards (one hub for Draft, three for Pro — the plan difference made physical), the closing section and the How it works hero. Reduced motion or no WebGL shows the flat mark.

## Sixth pass — polish from 11 more design skills (2026-11-19)

Read (cloned to scratch, read only): `jakubkrehel/make-interfaces-feel-better`, `pbakaus/impeccable` (polish), `kylezantos/design-motion-principles`, `tponscr-debug/claude-skill-awwwards`, `xiaopu-ai/web-design`, `elayadesign/ai-design-skills`, `alirezarezvani/claude-skills` (epic-design), `secondsky/claude-skills` (design-review), `onewave-ai/claude-skills`, `jezweb/claude-skills` (design-loop), `zhuyansen/awesome-claude-design-skills` (index). `github/awesome-copilot` could not be cloned (disk full).

Applied:
- **Type:** `text-wrap: balance` on headings, `pretty` on body, antialiased smoothing, tabular numbers on prices and counters.
- **Surfaces:** layered transparent shadows for elevation on cards and plans instead of borders that only faked depth; 1px low-opacity outline on screenshots.
- **Interaction:** buttons press to `scale(0.96)`; hover lifts only on real hover devices (no stuck hover on phones); property-specific, interruptible transitions; 44px minimum targets on FAQ rows.
- **Rhythm:** section padding varies (96 / 112 / 128 / 160) so the page does not read as one repeated template block.
- **Review:** reduced motion emulated in a real browser (desktop and phone): still scene, no pins, no Lenis, nothing left invisible, no horizontal scroll, no errors. axe-core WCAG 2 A/AA on /, /pricing, /how, /example, /login, /demo-shop: 0 violations after fixing an `aria-label` on a plain paragraph.

## Seventh pass — what was still missing (2026-11-19)

Also read `github/awesome-copilot` → `premium-frontend-ui` (sparse checkout). Took its scroll-direction header; skipped its custom cursor (removed earlier on purpose) and preloader (we removed the fake splash).

Added or fixed after a full page audit:
- **Smart header:** hides while scrolling down, returns on scroll up; never while focused or the menu is open.
- **Phone header:** one row (logo, Menu, Sign in); the full-screen menu was trapped inside the header by its blur filter, now fixed; logo stays visible over the open menu.
- **"What changes on a normal day":** before / with Welcly rows, factual about Welcly only, no competitor claims.
- **Changelog:** new entries for the redesign and the chatbot pivot; headline no longer overflows on phones. 404 label tidied.
- **Checks:** axe-core WCAG A/AA on 10 pages (/, /pricing, /how, /example, /login, /demo-shop, /changelog, /privacy, /terms, 404): 0 violations after fixing a faint "taken slot" label. Reduced motion re-checked: nothing hidden, no errors, no sideways scroll.
