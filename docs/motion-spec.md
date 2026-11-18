# Motion spec — v2 (from scratch)

Written before animation code (CLAUDE.md rule). Easings and durations from WELCLY-DESIGN.md v2. Only `transform` and `opacity` animate in the DOM; the WebGL scene moves its own camera and meshes. All DOM motion runs in one `gsap.matchMedia()` with `desktop` (≥901px + fine pointer allowed), `mobile` (<901px) and `reduce` branches.

| Section | Trigger | Property | Duration | Easing | Reduced-motion fallback |
| --- | --- | --- | --- | --- | --- |
| Hero headline | load | SplitText lines, yPercent 110→0 masked | 1.1s, stagger 0.09 | expo.out | Shown, no split |
| Hero copy + form | load +0.35s | opacity 0→1, y 16→0 | 0.9s | expo.out | Shown |
| Counter room scene | pinned, `top top` → `+=5200` | camera position/target, hub position/rotation, screen texture state, card positions — all read from one progress value | scrub 0.8 | none (smoothstep per beat inside the scene) | One still frame (docked, answering); no pin |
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
