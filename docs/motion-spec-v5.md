# Motion spec v5: direction A, "the product is the hero"

Status: approved by the owner on 2026-11-22 and built (`components/home/product-hero.tsx`).

The owner chose direction A on 2026-11-22. The counter room, the laptop and the enamel hub ("the blue bell") leave the home page. The hero becomes one large, real chat window that tells the whole story as you scroll. It is the only signature moment on the site.

## What goes away
- `scene/counter-scene.tsx`, `scene/counter-story.tsx`, the WebGL room, the poster image, the bell sound.
- `three/hub-3d.tsx` on pricing, the closing section and How it works. These become flat product crops: a chat bubble, a lead card, the Monday report.
- The big enamel-blue surfaces: the login page block, the cabinets, the blue footer wordmark. Blue stays only on buttons, links and focus rings.

## Palette (needs approval: it changes WELCLY-DESIGN.md)
Built from the current tokens, with fewer of them used:

| Role | Token | Use |
| --- | --- | --- |
| Ground | Raised `#FFFFFF` | Most sections are white. |
| Soft ground | Porcelain `#F1F2F4` | Alternate sections and the Studio canvas. |
| Ink | `#121733` | Text, and one dark section (the product story) for contrast. |
| Mute | `#565C75` | Secondary text. |
| Line | `#D8DBE3` | Hairlines. |
| Action | Enamel `#2438A8` | Buttons, links and focus only. No blue panels. |
| Brass | `#E3B341` | Removed from the marketing site. |

## The hero sequence (desktop and tablet ≥ 768px)
One pinned section, `top top` → `+=320%`, scrubbed. Everything is real HTML: the same `chat-panel` markup visitors get, not a picture.

| Beat | Scroll progress | What happens | Properties | Easing |
| --- | --- | --- | --- | --- |
| 0. Load | before scroll | Headline lines rise in. Below them the chat window sits small (scale 0.72), lower down (y 18vh) and slightly tilted back (rotateX 14deg). | SplitText yPercent 110→0; window opacity 0→1 | expo.out, 1.1s, stagger 0.08 |
| 1. Lift | 0 → 0.18 | The headline moves up and fades; the window straightens and grows to full size, centred. | headline y 0→-12vh, opacity 1→0; window scale 0.72→1, y 18vh→0, rotateX 14→0 | none (scrub) |
| 2. Question | 0.18 → 0.30 | A visitor's question bubble appears: "Do you ship to Canada?" | bubble opacity 0→1, y 12→0 | none |
| 3. Reading | 0.30 → 0.40 | Typing dots, then three page chips ("Shipping", "Returns", "FAQ") light up one by one in the source row. | chip opacity 0.3→1, scale 0.96→1 | none |
| 4. Answer | 0.40 → 0.62 | The answer appears word by word, then its source link fades in. | each word opacity 0→1 (one tween per word, spread across the range) | none |
| 5. Lead | 0.62 → 0.76 | An email field slides in; a "Saved to your Studio" tag appears beside the window. | field y 16→0, opacity; tag x 24→0, opacity | none |
| 6. Dock | 0.76 → 1 | The view pulls back: a plain shop page fades in around the window, and the window shrinks into the bottom-right corner as a chat bubble. A caption says "One line of code. Your site, answering." | window scale 1→0.28 plus x/y to the corner; page opacity 0→1, scale 1.08→1 | none |

Side captions (left of the window, one per beat) cross-fade: opacity 0→1 with y 16→0 in, then out to y -16. A thin progress line runs along the right edge (scaleY 0→1).

## Rest of the page (Apple-style, calm)
| Section | Trigger | Property | Duration | Easing |
| --- | --- | --- | --- | --- |
| Section headlines | enter, top 85% | SplitText lines yPercent 110→0, masked | 1.1s, stagger 0.08 | expo.out |
| Product crops (lead card, report, Studio) | scroll through | scale 0.9→1, y 60→0, while in view | scrub 0.6 | none |
| Big statement ("If it does not know, it says so.") | scroll through | words opacity 0.15→1 in reading order | scrub | none |
| Studio screenshot | pinned briefly (+=60%) | scale 0.86→1, border radius stays 12 | scrub | none |
| Pricing number | enter | count $0→$24 | 1.2s | power3.out |
| Hover and press | pointer | lift -2px, press scale 0.97 | 0.25s | power3.out |
| Lenis | marketing pages | lerp 0.1 on gsap.ticker | n/a | n/a |

## Phone (< 768px)
- No pin and no WebGL. The hero shows the window at full size. Each beat plays once as it scrolls into view (toggleActions "play none none none"): question, chips, answer, lead. Total under 2.5s.
- The dock beat becomes a static picture of the bubble on a shop page.
- Target: settled in under 3s on a throttled phone (it is about 10s today).

## Reduced motion
- No pin, no Lenis, no scrub, no SplitText. The finished conversation is shown (question, answer, source, lead), then the docked picture. Nothing starts hidden.

## Rules kept
- Only transform and opacity animate.
- Everything sits in one `gsap.matchMedia()` with `desktop`, `mobile` and `reduce` branches; the `useGSAP` scope cleans up.
- The Studio has no scroll motion: only 0.25s colour and background changes.
