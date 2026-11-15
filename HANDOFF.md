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

6. **Removed**: `webgl-hero.tsx`, `webgl-scene.tsx`, `scroll-story.tsx`, opening counter animation, redundant vow/promise/how sections

### Other branches (merged or ready)

- PR #10 (`feat/questions-inbox` → `main`): unanswered questions inbox
- PR #11 (`feat/refresh-and-paste` → `feat/questions-inbox`): refresh clerk + paste content

## What is NOT built or tested

- Hero rework (tilting paper sheets on pointer move)
- Section-heading SplitText motion
- Merged "Honest limits" typographic list
- Closing rework (full-bleed moss, sheets settle)
- **Reading room** (streaming crawl progress for the 60-second wait)
- **Dashboard** Home, Conversations, Knowledge screens
- Phone layout verification for bell, day, oneline sections
- Reduced-motion verification for bell, day, oneline
- Lighthouse budget check with 3D chunk

## Next 3 steps

1. **Hero rework + section-heading motion** — Add tilting paper sheets to the hero right side, implement SplitText line reveals on all section headings
2. **Merged "Honest limits" + closing rework** — Combine limits/promise into one typographic list with strike-through reveals; full-bleed moss closing with sheets settling
3. **Reading room** — Stream crawl progress from POST /api/shops, show pages dropping in as sheets with real titles, sentences found, suggested first question, fallback to paste

## Decisions you still need to make

- Should PRs #10 and #11 be merged before dashboard work begins? (Plan says yes)
- Reading room or dashboard first? (Plan says reading room, step 5)
- Any changes to the black palette shift?

## Test & build commands

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

All four pass as of commit `55592a4`.
