# Welcly — Handoff

Last updated: 2026-11-15 · Branch: `design/world-class`

## What is done

### Homepage design v2 (branch `design/world-class`, not pushed)

1. **3D brass service bell** (`src/components/bell-scene.tsx`, `src/components/bell-hero.tsx`)
   - LatheGeometry bell with meshPhysicalMaterial brass PBR, studio lighting, contact shadows
   - Pinned scroll-driven animation: drop → tilt → press → ring waves → step aside
   - Three captions, question bubble, quoted answer with source
   - Mobile/reduced-motion: still pose at p=0.8

2. **Paper-sheets scroll story** (`src/components/pages-story.tsx`)
   - 5 DOM sheets in CSS 3D (Returns, FAQ, Shipping, About, Visit)
   - Pinned 400vh scrub: arrive → fan → question → sweep/dim → forward → highlight → lift sentence → answer → unknown → email card
   - Sentence lifts off the page and lands in the chat as the answer

3. **"A day at the counter"** timeline section in `src/app/page.tsx`
   - Four stops: 09:12, 13:40, 18:05, 09:03 with `data-draw` rule and `data-stagger` track

4. **"One line. That's the install."** section in `src/app/page.tsx`
   - Embed snippet on dark card, mini shop page, launcher button

5. **Color palette shift** (`src/app/globals.css` + 5 files)
   - Moss green (#3C5946) → black (#000000) for sharper contrast

6. **Hero rework** (`src/components/hero-sheets.tsx`, `src/app/page.tsx`, `src/app/globals.css`)
   - Two columns: headline, copy and form on the left; three paper sheets (Shipping, FAQ, Returns) on the right
   - Sheets tilt toward the pointer on desktop with a fine pointer only (`gsap.quickTo`, power3.out, 0.6s)
   - On phones the sheets sit below the form; checked at 1440 and 390

7. **Section-heading reveals** (`src/components/marketing-motion.tsx`)
   - Any `h2[data-heading-reveal]` gets masked SplitText lines, yPercent 110 → 0, expo.out 1.1s, stagger 0.09
   - The accessible name is kept with `aria-label`; skipped entirely under reduced motion

8. **Removed**: `webgl-hero.tsx`, `webgl-scene.tsx`, `scroll-story.tsx`, opening counter animation, redundant vow/promise/how sections

### Other branches (merged or ready)

- PR #10 (`feat/questions-inbox` → `main`): unanswered questions inbox
- PR #11 (`feat/refresh-and-paste` → `feat/questions-inbox`): refresh clerk + paste content

## What is NOT built or tested

- Four-chapter homepage (from `~/Desktop/setup_seo_scope.py/WELCLY-NEXT-STEPS.md`): chosen; motion spec written in `WELCLY-CHAPTERS-SPEC.md`, waiting for approval. No code yet.
- Merged "Honest limits" typographic list
- Closing rework (full-bleed moss, sheets settle)
- **Reading room** (streaming crawl progress for the 60-second wait)
- **Dashboard** Home, Conversations, Knowledge screens
- Phone layout verification for bell, day, oneline sections
- Reduced-motion verification for bell, day, oneline
- Lighthouse budget check with 3D chunk

## Next 3 steps

1. **Four-chapter homepage, phase A** (direction chosen 2026-11-15): once `WELCLY-CHAPTERS-SPEC.md` is approved, build the chapter index, pinned shell, 3D phone and laptop, chapters I–IV (bell reused in IV), and the mobile/reduced-motion stacked stills. Check at 1440 and 390.
2. **Merged "Honest limits" + closing rework**: combine the limits and promise copy into one typographic list with strike-through reveals, and rework the closing section.
3. **Reading room**: stream crawl progress from POST /api/shops, show pages dropping in as sheets with real titles and sentences found, suggest a first question, fall back to paste.

## Decisions you still need to make

- Should PRs #10 and #11 be merged before dashboard work begins? (Plan says yes)
- Reading room or dashboard first? (Plan says reading room, step 5)
- Sign off the black and white hex values (#ffffff / #000000 / #5c5c5c / #d9d9d9 / #262626); WELCLY-DESIGN.md still lists the moss palette.
- Should existing shops get brand_color #000000? That needs a one-off database update.
- Approve `WELCLY-CHAPTERS-SPEC.md` (motion spec), plus its decisions: hero chat demo vs paper sheets, which repeating sections to cut.

## Test & build commands

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

All four pass (12 tests) after the hero rework commit.
