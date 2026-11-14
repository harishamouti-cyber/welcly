# Welcly homepage motion spec — APPROVED

Draft 1 · 14 November 2026 · **approved by Haris 14 Nov 2026** · branch `design/apple-style-home`

Approved before any animation code (CLAUDE.md motion rule + playbook process step 1). The four open questions resolved to the defaults below. Values use only `WELCLY-DESIGN.md` tokens — no new easings, durations, colors, or spacing. Everything animates **transform and opacity only**. All of it lives inside one `gsap.matchMedia()` with `desktop`/`mobile`/`reduce` + `fine` conditions.

## Tokens in play (from DESIGN.md, for reference)
- Easings: `expo.out` reveals · `power4.inOut` transitions · `power3.out` UI · **no ease (linear) for scrub**
- Durations: micro `0.25s` · ui `0.5s` · reveal `0.9–1.2s` · page `1.0–1.4s`
- Palette: Paper `#F3F5F2` · Moss/Accent `#3C5946` · Ink `#202820`
- Lenis `{ lerp: 0.1 }`, driven by `gsap.ticker`; **not created under reduced motion**

## Legend
- **Scrub** = tied to scroll position, linear, no easing. **Stagger** blank = n/a.
- "Mobile" = `≤700px` (matches existing `desktop: (min-width: 701px)` breakpoint).
- "Reduced motion" = what `prefers-reduced-motion: reduce` users get (static end-state unless noted).

---

## A. Already built — keep, retune only

| # | Element | Trigger | From → To | Dur | Ease | Stagger | Scroll start → end | Mobile | Reduced motion |
|---|---------|---------|-----------|-----|------|---------|--------------------|--------|----------------|
| A1 | **F01 Preloader** (`#opening`) | Load, first visit only (sessionStorage `welcly-opened`) | counter 00→100, then `clipPath inset(0 0 100%)` | **0.9s count + 0.7s lift ≈ 1.0–1.3s total** (trimmed from current ~1.6s) | power2.out → power4.inOut | — | — | Same, counter smaller | **Skipped** — overlay removed instantly, no count |
| A2 | **Hero heading** `[data-hero]` | Load (after preloader) | SplitText lines, masked, `yPercent 110→0` | 1.1s | expo.out | 0.09 desktop / 0.04 mobile | on load | Same, tighter stagger | Static, full opacity, no split |
| A3 | **Hero form row** `[data-hero-form]` | Load | `opacity 0→1, y 16→0` | 0.8s | power3.out | — (delay 0.3s) | on load | Same | Static |
| A4 | **Live demo frame** `[data-demo-frame]` | Scroll into view | `opacity 0→1, y 24→0` | 0.9s | expo.out | — | `top 95%`, once | Same | Static |
| A5 | Page transition curtain | Internal marketing link click | `yPercent 100→0` out, `-100` in | 0.35s | power4.inOut | — | — | Same | No curtain — plain navigation |

**Change to A5 → see C8 (F21):** replace the curtain with the View Transitions API where supported, keep the curtain as the fallback.

---

## B. New — the signature moment (F05 + F09/F10 pinned scroll story)

One pinned section, ScrollTrigger `pin: true` + `scrub: 1`, built from **DOM UI, not video**. Each beat is a sub-timeline mapped to a slice of the pinned scroll distance. Beats read in order; scrubbing back reverses them.

Pin length: ~`350vh` desktop. **Mobile: not pinned** — a shorter 3-beat stacked version, each beat a `top 80%` reveal. **Reduced motion: static frames**, each beat shown as a finished still with a short caption, no pin, no scrub.

| # | Beat / element | Trigger | From → To (transform/opacity only) | Dur (scrub fraction) | Ease | Stagger | Scroll start → end | Mobile | Reduced motion |
|---|----------------|---------|-------------------------------------|----------------------|------|---------|--------------------|--------|----------------|
| B0 | Section pin | Section hits top | pin wrapper fixed | — | — | — | `top top` → `+=350%` | **No pin**, flows normally | No pin |
| B1 | Shop site panel slides in | Beat 1 | `xPercent 8→0, opacity 0→1` | ~0.15 of scrub | none (scrub) | — | 0–15% of pin | `top 80%` reveal, 0.9s expo.out | Static: shop panel shown |
| B2 | Clerk "reads" pages — Shipping / Returns / FAQ cards flip | Beat 2 | Flip plugin: cards reorder/scale as each is read; `opacity 0.4→1` on active | ~0.25 of scrub | none (scrub) | 0.08 between cards | 15–40% | Simplified: 3 cards fade in, 0.5s, stagger 0.1 | Static: three cards, active one marked |
| B3 | Visitor asks "Do you ship to Canada?" | Beat 3 | question bubble `y 12→0, opacity 0→1` | ~0.10 | none (scrub) | — | 40–50% | reveal 0.5s power3.out | Static: question shown |
| B4 | Matching sentence highlights on shipping page | Beat 4 | highlight box `scaleX 0→1` (origin left), `opacity 0→1` | ~0.10 | none (scrub) | — | 50–60% | reveal 0.5s | Static: sentence pre-highlighted |
| B5 | Sentence lifts off page → lands in chat with its source | Beat 5 | **Flip** from page position to chat bubble; `opacity` constant, transform only | ~0.20 | none (scrub) | — | 60–80% | Flip on `top 70%`, 0.9s power4.inOut | Static: answer already in chat w/ source label |
| B6 | Unknown question → "I don't know — leave your email" + email card slides to owner inbox | Beat 6 | email card `xPercent 0→100` into inbox tray, `opacity 1` | ~0.20 | none (scrub) | — | 80–100% | reveal + short slide 0.6s power3.out | Static: "I don't know" state + card in inbox |

Notes:
- B2 and B5 are the only Flip uses; everything else is plain transform.
- No layout-affecting properties; Flip animates via transforms. `will-change: transform` set on the shop panel, highlight, and email card only, cleared on complete.

---

## C. New — supporting motion

| # | Element (feature) | Trigger | From → To | Dur | Ease | Stagger | Scroll start → end | Mobile | Reduced motion |
|---|-------------------|---------|-----------|-----|------|---------|--------------------|--------|----------------|
| C1 | **F20 Smart header** `SiteHeader` | Scroll direction | hide: `yPercent 0→-100` on scroll down; show: `-100→0` on scroll up | 0.5s | power3.out | — | direction change, past 80px | Same | Header static, always visible |
| C2 | **F12 + F31 Decoding status** in `CreateClerk` form | After submit, while crawling | text swaps "Reading /shipping… /returns… /faq…"; caret/line `opacity 1↔0.4` pulse | micro 0.25s per swap | power3.out | 0.1 between lines | — (state, not scroll) | Same, fewer lines | Plain text "Reading your pages…", no pulse |
| C3 | **F11 Shopper-questions marquee** | Always + scroll velocity | baseline `x` drift; velocity adds to speed | linear loop | none | — | whole section in view | Same, slower baseline | **Static row**, no scroll, no velocity |
| C4 | **F14 Statement counters** ("0 invented prices", "1 line of code", "$24 a month") | Scroll into view | number counts up `0→target`; label `opacity 0→1, y 12→0` | 0.9–1.2s | expo.out | 0.12 between statements | `top 80%`, once | Same | **Final numbers shown**, no count |
| C5 | **F34 Background paper→moss** on entering demo | Scroll through demo section | `--bg` Paper `#F3F5F2` → Moss `#3C5946` (and ink inverts) | scrub | none (scrub) | — | demo `top 70%` → `center center` | Same, shorter range | Jump to final color, no tween |
| C6 | **F16 Magnetic CTA** — main CTA only | Pointer move, desktop `fine` only | `x/y → (pointer − center) × 0.35`; leave → 0 | 0.6s | power3.out | — | — | **Disabled** (touch) | Disabled |
| C7 | Grain overlay | Static | `opacity 0.06`, `pointer-events none` | — | — | — | — | Same | Same (static, fine) |
| C8 | **F21 View Transitions** between marketing pages | Internal nav (`/`, `/how`, `/pricing`, `/example`, `/privacy`, `/terms`) | cross-fade / shared element via View Transitions API | ~0.35s (UA) | UA default | — | — | Same | **Instant nav**; curtain fallback also disabled |
| C9 | **F35 404 page** (`not-found.tsx`) | Load | wordmark/mark `opacity 0→1, y 12→0`; one line of copy | reveal 0.9s | expo.out | 0.08 | on load | Same | Static |

Scope guard (from handoff "leave out"): no 3D/R3F, particles, shaders, sound, physics, WebGL distortion, draggable gallery, theme toggle, custom cursor. **Dashboard and app screens get no new motion.**

## C6 note — magnetic scope change
Current code (`marketing-motion.tsx:186`) applies magnetic to `.hero .btn, .pricing-plan .btn`. Per F16 this narrows to **the one primary CTA only**. Flag for approval: keep both, or narrow?

---

## Performance budget (playbook gate, must hold)
- Lighthouse mobile **≥ 85**, LCP **< 2.5s**, CLS **< 0.1**.
- Transform/opacity only; `will-change` added per-element and cleared on complete.
- ScrollTrigger `invalidateOnRefresh` for the pin; `ScrollTrigger.refresh()` after fonts load to avoid CLS.
- One pin on the page (B0). Marquee (C3) and paper→moss (C5) share the Lenis ticker, no extra rAF loops.

## Resolved (approved 14 Nov 2026)
1. **C6**: magnetic on the **primary CTA only** (narrowed from hero + pricing).
2. **B0 pin length**: **350vh** desktop.
3. **C5**: **full moss background** behind the whole demo, ink inverts; AA contrast to be confirmed when built.
4. **C8**: **View Transitions API primary**, existing curtain kept as the no-support fallback.

## Build order (one section per turn)
1. Page chrome — A1 preloader retune + C1 smart header. ← in progress
2. B — signature pinned scroll story (F05/F09/F10).
3. C visual pieces — C3 marquee, C4 counters, C5 paper→moss, C2 decoding status.
4. C8 View Transitions, C9 404, C6 magnetic narrow, final perf/Lighthouse pass.
