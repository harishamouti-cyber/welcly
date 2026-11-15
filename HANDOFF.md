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

### Four-chapter homepage, phase B

- `src/components/chapter-scene.tsx`: a browser-window object (the shop's site) takes over chapter II from the laptop. The laptop is now the owner object and rises in IV with the dashboard. The beat timings are in `WELCLY-CHAPTERS-SPEC.md` §6b.
- Checked at 1440×900, 1024×768 and 390 (phone stills).
- Lighthouse on the production build: mobile 95 / 100 / 100 / 100 with CLS 0; desktop 91 with LCP 0.6s.
- Mobile LCP: Lighthouse's simulated mode reports 2.9s, but that is a modelling artifact (it counts async scripts against the headline). Measured with applied mobile throttling, LCP is 1.6s and performance 98–99, so it is within budget. To re-check: `npx lighthouse <url> --throttling-method=devtools`. After deploy, confirm with real-user data (Vercel Speed Insights).

### Section motion (spec §8, approved and built)

- `src/components/section-motion.ts` (called from `marketing-motion.tsx`):
  - Day at the counter: on desktop the stops are scrubbed to the drawing rule, the 18:05 note types itself in, and the 09:03 answer gets highlighted.
  - One line: the snippet types in, then the launcher and a question bubble appear.
  - Clerk vs chatbot: rows are scrubbed in, and each generic answer is struck through line by line.
  - Pricing: an odometer rolls the $24.
  - Closing: a black panel rises behind the section. Its headline uses `mix-blend-mode: difference`, and the button flips to white.
  - Phones (≤ 900px) get the same effects without scroll-scrubbing; reduced motion gets the final states.
- `src/components/place-switch.tsx`: text tabs with a moving underline (transform only), and the question and answer swap out and in.
- `src/components/question-marquee.tsx`: the marquee pauses on hover (fine pointers only).
- `src/app/page.tsx`: motion hooks (`data-day`, `data-versus`, `data-odo`, `data-closing`), a typed code snippet, the launcher bubble, and the closing panel. The closing section now goes full-bleed with an inner `.wrap`.
- `globals.css`: `.place-stage p` narrowed to `> p`, which fixes the Places question rendering at body size. The leftover sage `#c3cac2` and the bell rule are removed.
- Checked at 1440 and 390. Reduced motion is checked by reading the code only.

### Clerk answers: small talk, typos, password-protected stores

- `src/lib/answers.ts`:
  - `smallTalk()`: greetings ("hey", "hi", "good morning"), "how are you", "thanks", "bye" and "who are you / are you a bot" get a short friendly reply instead of "I don't know". Greetings reply with the shop's own greeting. These replies state no shop facts, so the grounding rule still holds.
  - A greeting in front of a real question is stripped ("hi, do you ship to canada" answers the question).
  - `correctWord()`: misspelled words are corrected toward words the shop's pages actually use, or known synonyms ("delievery" → shipping, "retrun" → return, "shipp" → shipping). Words must share the first letter; words under 4 letters and numbers are never changed.
  - New filler words: time, today, allowed, allow, permitted (so "dogs allowed?" matches "Dogs are welcome").
- `src/lib/crawler.ts`: `isPasswordPage()`. A password-protected Shopify store now fails with a clear message instead of creating a clerk that read only the password page (this is what happened to the rankpilot test store).
- `tests/clerk.test.ts`: 3 new tests (17 total).

### Reading room (spec approved and built)

- `WELCLY-READING-ROOM-SPEC.md` §8 has what was built and checked.
- `src/lib/crawler.ts`: crawl progress events, `pickFound`, `suggestQuestion`.
- `src/app/api/shops/route.ts`: streams NDJSON when asked (`Accept: application/x-ndjson`), old JSON otherwise.
- `src/components/reading-room.tsx` (new) and `src/components/create-clerk.tsx`: the form grows into the room; pages appear one every 0.6s with a real sentence; odometer; suggested question; **Meet your clerk**; Cancel and Esc.
- `globals.css`: `/* --- Reading room */` replaces the old decoding line.
- `tests/clerk.test.ts`: 2 new tests (14 total).

### Footer (fuller)

- `src/components/site-footer.tsx`: the footer now has the tagline, the clerk's three promises (answers only from your pages, says "I don't know", passes the email to you), a "Paste your shop link" link, four link columns (Product, On the counter, Your shop, The small print, linking existing pages and homepage sections), a full-width wordmark and a "Back to top" link. No new pages were added and there's no motion.
- `globals.css`: footer styles. Below 1100px the intro sits above the columns; below 700px the columns are two across.
- Checked at 1440, 1024 and 375 (no sideways scroll).

### Fixes and cleanup (earlier)

- `chapter-scene.tsx`: the scene's frame callback runs at priority −1, so the camera and objects are posed before drei `<Html>` places the screens. Before this, the screens trailed the 3D bodies by one frame while moving and covered the top edges of the phone and the laptop.
- `globals.css`: dead rules removed (4,645 → 3,464 lines). Only selectors whose classes appear in no source file were removed, plus `.limits`, which was checked by hand. `.counter*` stays because `/how` uses it.

### Earlier on this branch

- A day at the counter timeline, the one-line install section, the black/white palette, and removal of the opening counter.

### Other branches

- PR #10 (`feat/questions-inbox` → `main`) and PR #11 (`feat/refresh-and-paste`) are open and not merged.

## What is not built or tested

- Reduced motion was checked only by reading the code: it uses the same CSS path as phones, which was checked at 390. It was not emulated in a browser.
- Not checked on a real phone, and not at window widths between 901 and 1200px.
- The dashboard screens.
- Reading room: the error message in the browser UI (checked only as a stream line), reduced motion in a browser, and a real phone.

## Next 3 steps

1. **Push and open a PR** for `design/world-class`, then check the Vercel preview on a real phone and with reduced motion on.
2. **Reading room follow-ups**: check it on a real phone and with reduced motion; add "Paste your content instead" once PR #11 merges.
3. **Dashboard**: Home and Conversations (WELCLY-DESIGN-V2.md §3), after PRs #10 and #11 merge.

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
