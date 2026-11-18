# Motion spec — award redesign

Written before animation code (CLAUDE.md rule). Easings and durations come from WELCLY-DESIGN.md: expo.out reveals, power4.inOut transitions, power3.out UI, none for scrub; micro 0.25s, ui 0.5s, reveal 0.9–1.2s. Only `transform` and `opacity` animate. All of it runs inside one `gsap.matchMedia()` with `desktop` (≥901px), `mobile` (<901px) and `reduce` (prefers-reduced-motion) branches.

| Section | Trigger | Property | Duration | Easing | Reduced-motion fallback |
| --- | --- | --- | --- | --- | --- |
| Hero headline | page load | SplitText lines, yPercent 110→0 (masked) | 1.1s, stagger 0.09 (0.04 mobile) | expo.out | Text shown, no split |
| Hero sub + form | page load, +0.35s | opacity 0→1, y 16→0 | 0.9s | expo.out | Shown |
| Hero 3D object | pointer move (fine pointer) | object rotation x/y ±0.35rad, lerped 0.06/frame in the render loop | continuous | linear lerp | Not mounted; CSS still of the mark |
| Hero 3D object | scroll, hero top→bottom | object rotation y +1.2rad, position y +1.4, page orbit spread; canvas opacity 1→0 last 30% | scrub 0.8 | none | Not mounted |
| Header | scroll past hero | opacity of ink backing 0→1 (separate layer) | 0.25s | power3.out | Backing always on |
| Story (signature, desktop) | pinned, `top top` → `+=3600` | timeline: 4 chapters; URL characters, page rows, chat bubbles, lead/booking cards — opacity + y/scale | scrub 0.6 | none (per tween linear) | Not pinned; four chapters stacked, final state shown |
| Story chapter index | story progress | active dot scale 1→1.6, label opacity | 0.25s | power3.out | Static numbered list |
| Story (mobile) | each chapter enters (top 80%) | opacity 0→1, y 24→0 | 0.9s | expo.out | Shown |
| Section headings (`[data-split]`) | enters (top 85%) | SplitText lines yPercent 110→0 | 1.0s, stagger 0.08 | expo.out | Shown |
| Feature tiles (`[data-rise]`) | enters (top 88%), batched | opacity 0→1, y 32→0 | 0.9s, stagger 0.06 | expo.out | Shown |
| Chatbot switcher | click tab | Flip of active pill + widget preview | 0.5s | power3.out | Instant swap |
| Settings playground | change name/tone/colour | Flip of preview layout; bubble opacity | 0.5s | power3.out | Instant swap |
| Pricing cards | enters (top 85%) | y 40→0, opacity 0→1, stagger 0.1 | 1.0s | expo.out | Shown |
| Magnetic CTAs | pointermove (fine pointer, desktop) | x/y toward pointer ×0.3 | 0.5s | power3.out | Off |
| Marquee of shop types | always | xPercent 0→-50 loop | 40s | none | Static row |
| Smooth scroll | marketing pages | Lenis lerp 0.1 on gsap.ticker | — | — | Lenis not created |
| Dashboard | — | hover/focus colour only (CSS 0.25s) | 0.25s | CSS ease | Same |
| Chat widget | new message | opacity 0→1, y 8→0 (CSS) | 0.25s | cubic-bezier(.16,1,.3,1) (expo.out) | No animation |
