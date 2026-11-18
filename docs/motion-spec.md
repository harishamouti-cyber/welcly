# Motion spec — v2 (from scratch)

Written before animation code (CLAUDE.md rule). Easings and durations from WELCLY-DESIGN.md v2. Only `transform` and `opacity` animate in the DOM; the WebGL scene moves its own camera and meshes. All DOM motion runs in one `gsap.matchMedia()` with `desktop` (≥901px + fine pointer allowed), `mobile` (<901px) and `reduce` branches.

| Section | Trigger | Property | Duration | Easing | Reduced-motion fallback |
| --- | --- | --- | --- | --- | --- |
| Hero headline | load | SplitText lines, yPercent 110→0 masked | 1.1s, stagger 0.09 | expo.out | Shown, no split |
| Hero copy + form | load +0.35s | opacity 0→1, y 16→0 | 0.9s | expo.out | Shown |
| Counter room scene | pinned, `top top` → `+=5200` | camera position/target, hub position/rotation, screen texture state, card positions — all read from one progress value | scrub 0.8 | none (smoothstep per beat inside the scene) | One still frame (docked, answering); no pin |
| Scene render (v3) | always while visible | high-fidelity render: 2x pixel ratio, 4096 VSM soft shadows, GTAO, light bloom, MSAA; drops to 1.25x and no AO if the first 60 frames average over 24 ms | — | — | Poster still, no WebGL motion |
| Scene poster | page load | poster image under the canvas; canvas opacity 0→1 on first rendered frame | 0.6s CSS | ease | Poster or still frame |
| Hub docks | scene progress crosses 0.6 | service-bell "ding" (Web Audio), only if the visitor turned sound on | 1.8s decay | — | No sound unless enabled; still mode never rings |
| Live laptop screen | scene progress ≥ 0.93 | real DOM chat on the screen via CSS3D; opacity 0→1, then pointer events on; camera parallax off | 0.03 of scroll | smoothstep | Mobile/reduced: link to the sample shop instead |
| Studio screenshots | tab click | panel opacity 0→1, translateY 8→0 | 0.5s | expo.out curve | Instant swap |
| Scene pointer | pointermove, fine pointer | camera offset ±0.25 units, lerp 0.05/frame | continuous | linear lerp | Off |
| Chapter copy over scene | scene progress | opacity 0→1, y 24→0 per chapter, previous out to y -24 | in the scrub | none | Chapters stacked under the still |
| Chapter index | scene progress | active dot scale 1→1.6 | 0.25s CSS | ease | Static list |
| Shop-type tabs | click | Flip of the active pill; answer rows opacity 0→1, y 8→0 | 0.5s | power3.out | Instant |
| Answer path diagram | enters (top 75%), once | pulse dot along the path (translate), steps opacity | 1.2s | power3.out | Final state |
| Statement ("What it won't do") | scrub across the section | word opacity 0.18→1 in reading order | scrub | none | All words at 1 |
| Playground | control change | Flip of pill, widget and launcher | 0.5s | power3.out | Instant |
| Hover layer | hover / press | card translateY -2px, button y -1 / scale 0.98 | 0.25s | power3.out | No transform |
| Smooth scroll | marketing pages | Lenis lerp 0.1 on gsap.ticker | — | — | Not created |
| Dashboard | — | colour only | 0.25s CSS | ease | Same |
| Chat widget | new message | opacity 0→1, translateY 8→0 | 0.25s CSS | expo.out curve | None |

## v4 additions (2026-11-19)

| Section | Trigger | Property | Duration | Easing | Reduced-motion fallback |
| --- | --- | --- | --- | --- | --- |
| Scene opening shot | load | camera glides in from a wider, higher view | 2.4s | quart out | Still frame |
| Hub in the hero | load, then always until it docks | drops in from above, hovers (bob ±0.06), turns slowly, 1.75x size shrinking to 1x as it docks | 1.6s drop, continuous hover | quart out / sine | Still frame, docked |
| Plant | always | leaf rotation ±0.04 rad | continuous | sine | Still |
| Section headlines | enter (top 85%) | SplitText lines yPercent 110→0, masked | 1.1s, stagger 0.08 | expo.out | Shown |
| Section intros and notes | enter (top 90%) | opacity 0→1, y 20→0 | 0.9s | expo.out | Shown |
| Topic rows | scroll through the section | row 1 xPercent 6→-18, row 2 -18→6 | scrub 0.6 | none | Rows wrap, static |
| Topic pills | enter (top 80%) | opacity, scale 0.85→1, y 24→0, random order | 0.7s, each 0.035 | back.out(1.6) | Shown |
| Features (desktop) | pinned, horizontal | track x 0→-(overflow) via containerAnimation; each card opacity 0.25→1, y 60→0, rotate 2→0 | scrub 0.8 | none | Grid |
| Features (phone) | batch enter | opacity, y 40→0 | 0.9s, stagger 0.08 | expo.out | Shown |
| Settings widget | scroll | y 60→0 | scrub 0.6 | none | Static |
| Studio screenshot | scroll in | scale 0.86→1, y 80→0, opacity 0.4→1 | scrub 0.6 | none | Static |
| Language chat | enter (top 75%) | bubbles opacity, y 16→0, scale 0.96→1 one by one | 0.5s, stagger 0.32 | power3.out | Shown |
| Lists (hand-off, safety, steps, platforms, FAQ) | enter (top 82%) | opacity, y 28→0 | 0.8s, stagger 0.08 | expo.out | Shown |
| Prices | enter | count up $0→$24 (text) | 1.2s | power3.out | Final number |
| Closing headline | scroll in | scale 0.92→1 | scrub 0.6 | none | Static |
| Footer wordmark | enter | letters yPercent 100→0, opacity | 1s, stagger 0.05 | expo.out | Shown |
| Primary buttons | pointer (desktop mouse) | x/y toward pointer ×0.25 via quickTo | 0.5s | power3.out | Off |

| 3D hub objects (pricing, closing, How hero) | slot near viewport | pointer tilt (lerp 0.06), scroll-linked turn (±0.8 rad over the pass), float bob ±0.025 | continuous | lerp / sine | Flat mark, no WebGL |
| Opening splash | removed | the fake 00–100 loading counter is gone; the page renders at once | — | — | — |
| Smart header (all marketing pages) | scroll direction past 160px | translateY 0 → -100% while scrolling down, back on scroll up; never while focus or the menu is inside it | 0.35s CSS | expo.out curve | Always shown (no Lenis/ScrollTrigger under reduced motion) |
| Before / with Welcly rows | enter (top 85%) | "before" opacity, x -24→0; "with" opacity, x 32→0, scale 0.98→1 | 0.6s / 0.8s | power3.out / expo.out | Shown |
