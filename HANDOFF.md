# Welcly — Handoff

Last updated: 2026-11-15 · Branch: `design/world-class` (local, not pushed)

## What is done

### Four-chapter homepage, phase A (spec: `WELCLY-CHAPTERS-SPEC.md`, approved)

- `src/components/chapter-story.tsx`: the "How it works" section. Pinned for 500vh on desktop with motion (`scrub: 1`). It contains the chapter index on the left (I Ask, II Read, III Answer, IV Handoff), whose dotted line follows the active chapter (power4.inOut) and whose buttons jump to a chapter. It also holds the four captions and the flying sentence. Below 901px, or with reduced motion, it shows four flat stills instead; on desktop the same stills stay in the DOM, visually hidden, as the screen-reader version.
- `src/components/chapter-scene.tsx`: one lazy WebGL canvas, built in code. It holds a laptop (owner side, hinged lid, no logo), a phone (customer side) and the brass bell. Their screens are real DOM (drei `Html transform`, `distanceFactor={2}`, so 200 CSS px = 1 unit). Every pose is a pure function of scroll progress, following the beat table in the spec. The scene finds its screen elements through `data-ch="…"` attributes.
  - Deviation from the spec: during the chapter III close-up the laptop slides out of frame, and the camera returns to the wide shot at 0.75–0.82 rather than at the end, so the chapter IV dashboard is visible.
- `src/components/hero-chat.tsx`: the hero's right column, a small live chat. The question types out, typing dots appear, then the answer types out with its source.
- `src/app/page.tsx`: Hero → Chapters → Day at the counter → Marquee → Places → One line → Clerk vs chatbot → Pricing → Closing.
  - Cut: Stance, Offer reel, Limits, Statements, the bell section and the paper-sheets story.
  - Deleted files: `bell-hero.tsx`, `bell-scene.tsx`, `pages-story.tsx`, `hero-sheets.tsx`, `statements.tsx`, `offer-reel.tsx`.
- `src/components/marketing-motion.tsx`: `h2[data-heading-reveal]` gets masked SplitText line reveals.
- `src/app/globals.css`: black and white palette, plus the `/* Hero chat demo */` and `/* Four chapters */` blocks at the end.

### Earlier on this branch

- A day at the counter timeline, the one-line install section, the black/white palette, and removal of the opening counter.

### Other branches

- PR #10 (`feat/questions-inbox` → `main`) and PR #11 (`feat/refresh-and-paste`) are open and not merged.

## What is not built or tested

- Phase B: the browser-window 3D object (it should take over the shop page from the laptop screen in chapter II), and the Lighthouse pass.
- Reduced motion was checked only by reading the code: it uses the same CSS path as phones, which was checked at 390. It was not emulated in a browser.
- Not checked on a real phone, and not at window widths between 901 and 1200px.
- Dead CSS left from removed sections: `.stance*`, `.limits*`, `.statement*`, `.offer-reel`/`.reel-*`, `.pages-story`/`.ps-*`, `.bell*`, `.counter*`, `.story-*`. Remove it in a cleanup pass.
- The reading room (crawl progress during the 60-second wait) and the dashboard screens.

## Next 3 steps

1. **Phase B**: add the browser-window object for chapter II, then a Lighthouse pass (mobile ≥ 85, LCP < 2.5s, CLS < 0.1). Check widths 901–1200 and reduced motion.
2. **CSS cleanup**: delete the dead blocks listed above and re-check every homepage section at 1440 and 390.
3. **Reading room**: stream crawl progress from `POST /api/shops`, show each page read with its title and a sentence found, suggest a first question, and fall back to paste.

## Decisions you still need to make

- Sign off the black and white hex values (#ffffff / #000000 / #5c5c5c / #d9d9d9 / #262626); WELCLY-DESIGN.md still lists the moss palette.
- Should existing shops get brand_color #000000? That needs a one-off database update.
- Push `design/world-class` and open a PR? (Not pushed yet.)
- Merge PRs #10 and #11 before the dashboard work.

## Test and build commands

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

All four pass (12 tests) as of the phase A commit. If the dev server shows old code, stop and restart it; if typecheck fails on `.next/types`, run `rm -rf .next/types .next/dev/types`.
