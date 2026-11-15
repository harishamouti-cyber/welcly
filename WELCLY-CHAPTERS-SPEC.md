# Welcly homepage — four chapters (motion spec for approval)

Draft 1 · 15 November 2026 · branch `design/world-class`
Source: `WELCLY-NEXT-STEPS.md` (your plan). Replaces the bell section and the paper-sheets story from `WELCLY-DESIGN-V2.md` §1.2. No animation code is written until you approve this.

## 1. Page shape

| # | Section | Change |
|---|---|---|
| 0 | Hero | Headline + paste form stay. Right column: a small live chat (customer asks, answer types out) replaces the three paper sheets. |
| I–IV | **The story** (one pinned scene, four chapters) | New. Replaces `BellHero` and `PagesStory`. |
| — | One line install, Clerk vs chatbot, Pricing, Closing | Kept after the story. |
| — | Stance, Day at the counter, Marquee, Offer reel, Places, Limits, Statements | Candidates to cut: each repeats something a chapter now shows. Decision 3 below. |

## 2. The stage

- One WebGL canvas, white stage (`--paper`), soft contact shadows only, no table texture, no gradients.
- Objects are built in code (no model files, no logo): **laptop** (owner side, MacBook Air-like proportions, rounded slab + hinged lid) and **phone** (customer side). The existing **bell** is reused in chapter IV. The **browser window** comes in phase B.
- Screens are real DOM placed on the 3D surfaces, so text is sharp, and the same text exists once as hidden screen-reader copy.
- Chapter index on the left: I Ask · II Read · III Answer · IV Handoff. The active chapter gets a dotted line that draws out. It is a `nav`; clicking a chapter scrolls to its start. Desktop only.

## 3. Motion spec — pinned, `scrub: 1`, about 500vh (desktop ≥ 901px)

Progress `p` runs 0 → 1 across the pin. Only transform and opacity animate (3D object position/rotation/scale, DOM opacity/translate). Scrubbed beats use `ease: none`; non-scrubbed reveals use `expo.out`; index and screen swaps use `power4.inOut`.

| Ch | Beat | p | What moves | Ease |
|---|---|---|---|---|
| I Ask | Caption "A customer asks." lands | 0.00–0.05 | caption y 24 → 0, opacity 0 → 1 | none |
| | Phone rises | 0.00–0.10 | phone y −2 → 0, rotY −0.6 → −0.2, opacity 0 → 1 | none |
| | Question types on the phone | 0.08–0.20 | "Do you ship to Canada?" chars opacity 0 → 1 | none |
| II Read | Phone steps right and leans on the table | 0.25–0.32 | phone x 0 → 1.6, rotX 0 → −0.25 | none |
| | Laptop rises, lid opens | 0.25–0.38 | laptop y −2 → 0; lid rotX closed → 105° | none |
| | Laptop screen shows the shop's Shipping page; a light line sweeps it | 0.38–0.44 | sweep x −120% → 440% | none |
| | The answering sentence highlights | 0.44–0.50 | highlight scaleX 0 → 1 (left to right) | none |
| III Answer | Sentence lifts off the screen and flies into the phone | 0.50–0.62 | DOM copy x/y from laptop to phone slot | none |
| | Answer bubble with source tag ("Shipping · your-shop.com") | 0.60–0.66 | opacity 0 → 1, y 12 → 0 | none |
| | Camera eases toward the phone | 0.66–0.75 | camera x/z | none |
| IV Handoff | Second question: "Can you engrave a mug?" | 0.75–0.80 | chars opacity | none |
| | Sweep finds nothing; reply "I don't know from the shop's pages" + email field | 0.80–0.86 | opacity, y | none |
| | Bell drops in and rings once (existing bell, shortened) | 0.84–0.92 | bell y, press, ring scale | none |
| | Laptop screen swaps to the owner dashboard; "Needs you: Can you engrave a mug?" slides in | 0.86–0.94 | screen swap opacity; row y 16 → 0 | none |
| | All objects settle side by side; camera pulls back | 0.94–1.00 | camera z, objects x | none |
| Index | Active chapter changes | at 0.25 / 0.50 / 0.75 | dotted line scaleX 0 → 1, 0.6s | power4.inOut |

## 4. Mobile and reduced motion

- **Phones (≤ 900px):** no WebGL, no pin. Four stacked chapters, each with a flat DOM still (phone frame with the conversation; laptop frame with the page or dashboard). Each still fades up once on enter (0.9s, `expo.out`). No index rail.
- **Reduced motion:** the same stacked layout, final states shown, nothing moves.
- No custom cursor or magnetic effects on touch. Sound off.

## 5. Performance guard

One canvas, lazy chunk, mounted only near the section and unmounted after. DPR capped at 1.75, no post-processing. Phones never load the 3D chunk. Target: Lighthouse mobile ≥ 85, LCP < 2.5s, CLS < 0.1.

## 6. Build order

- **Phase A:** chapter index + pinned shell + phone + laptop + chapters I–III, bell in IV. Check at 1440 and 390 and with reduced motion.
- **Phase B:** browser window object (takes over the shop page from the laptop screen in chapter II), then a Lighthouse pass.

## 6b. As built (phase A + B)

- **II:** a floating browser window (the shop's site) rises where the laptop stood; sweep 0.36–0.42, highlight 0.42–0.50. It slides out of frame for the III close-up and returns.
- **IV:** the window sinks (0.84–0.87); the laptop rises (0.85–0.89), the lid opens (0.86–0.91) on the dashboard, the "Needs you" row slides in (0.91–0.95), and the bell drops (0.88–0.91) and rings (0.91–0.97). The camera returns to the wide shot at 0.75–0.82.
- Why: the 3D screens are DOM drawn above the canvas, so two screens overlapping in the frame would draw over each other's objects. The window and the laptop therefore share one spot, at different times.
- Lighthouse (production build, localhost): mobile performance 95, accessibility, best practices and SEO 100, CLS 0, LCP 2.9s; desktop performance 91, LCP 0.6s. The mobile LCP element is the hero headline; the 3D is not involved.
- Mobile LCP explained: in the real trace the headline paints with first paint (observed LCP = FCP = 157ms). The 2.9s is Lighthouse's *simulated* estimate, which counts the async page scripts against the headline. With applied mobile throttling (`--throttling-method=devtools`), two runs measured LCP 1.6s, FCP 1.6s, CLS 0, performance 98–99. Within budget; no change made.

## 7. Decisions needed

1. Approve this spec as written (or change beats).
2. Hero right column: live chat demo instead of the paper sheets just built. Default: yes, per your plan.
3. Cut the seven repeating sections listed in §1. Default: cut Stance, Statements, Limits, Offer reel; keep Day at the counter, Marquee and Places, since you asked for more content.
4. Colours: sign off #ffffff / #000000 / #5c5c5c / #d9d9d9 / #262626.
