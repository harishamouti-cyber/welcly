# Welcly DESIGN.md

Read this before writing any UI. Do not invent colors, fonts, easings, or spacing.

## Tokens
- Paper `#F3F5F2`
- Ink `#202820`
- Mute `#5C655D`
- Line `#D5DAD4`
- Raised `#FFFFFF`
- Accent `#3C5946` (hover `#2F4637`)
- Display: Instrument Serif, roman and italic (OFL). UI/body: Geist.
- Display size on marketing heroes: `clamp(4.6rem, 9.2vw, 9.4rem)`, line-height 0.84, letter-spacing -0.055em. Italic is used inside the headline.
- Headings: `clamp(2rem, 4vw, 4rem)`
- Body: 1rem–1.125rem, line-height 1.5
- Grid: 12 columns desktop, 4 mobile; gutter 24 / 16; margin `clamp(16px, 4vw, 64px)`
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192 only
- Radius: 8–12px

## Voice
Never write “AI-powered,” “revolutionary,” or emoji in product copy.
Do write: “Paste your website.” “It answers from your pages.” “If it does not know, it says so.”

## Motion
- expo.out for reveals, power4.inOut for transitions, power3.out for UI, none for scrub
- Durations: micro 0.25s, ui 0.5s, reveal 0.9–1.2s, page 1.0–1.4s
- Hero: SplitText lines, mask, yPercent 110→0, 1.1s expo.out, stagger 0.09s
- One orchestrated hero moment. Do not fade-up every section.
- Lenis `{ lerp: 0.1 }`, driven by gsap.ticker; do not create Lenis under reduced motion
- Animate transform and opacity only
- Touch: no custom cursor, no magnetic buttons, no hover-only content
- Grain overlay ~6% opacity, pointer-events none

## Brand files
`agenthost-brand/welcly-mark.svg`, `welcly-wordmark.svg`, `welcly-app-icon.svg`, favicons, `icon-*.svg`.
Mark metaphor: open shop counter.
