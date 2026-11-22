# Welcly DESIGN.md

Read this before writing any UI. Do not invent colors, fonts, easings, or spacing.

Version 2, 2026-11-19. The owner asked for a from-scratch redesign: the moss green, the serif and the orb are gone. This file replaces version 1.

## Version 3 changes (2026-11-22, approved by the owner)
Direction A, "the product is the hero". The counter room, the laptop and the enamel hub are gone. The hero is one real chat window that tells the story as you scroll (docs/motion-spec-v5.md).
- Most sections are white (`--raised`), alternating with porcelain. One ink section carries the product story; the closing band stays ink.
- Enamel is for buttons, links and focus only. No enamel panels, cards, pills or page backgrounds.
- Brass is no longer used on the marketing site.
- The signature moment is the pinned conversation, not a 3D scene. No WebGL on the marketing site.

## Idea
The shop counter, the moment a customer asks. Material vocabulary from real shopfronts: enamel signs, brass fittings, porcelain tiles, window light.

## Tokens
- Porcelain `#F1F2F4` — page ground
- Ink `#121733` — text, dark grounds (a navy-black, never a neutral #111)
- Mute `#565C75` — secondary text (5.9:1 on porcelain)
- Line `#D8DBE3` — hairlines
- Raised `#FFFFFF` — surfaces
- Enamel `#2438A8` (hover `#1B2C86`) — the brand and every primary action (8.6:1 on white)
- Brass `#E3B341` — highlight on ink or enamel only; on light grounds only as a fill under ink text
- CSS names: `--paper` (porcelain), `--ink`, `--mute`, `--line`, `--raised`, `--accent` (enamel), `--accent-hover`, `--brass`

## Type
- Display: Archivo variable, width 118, weight 620, sentence case, letter-spacing -0.035em. Hero `clamp(3.4rem, 7.4vw, 7.6rem)`, line-height 0.92.
- Headings `clamp(2rem, 4vw, 3.75rem)`, line-height 1.
- UI/body: Geist. Body 1rem–1.125rem, line-height 1.5.
- No all-caps labels, no single italic or coloured word inside a headline, no middle-dot meta strings, no arrows appended to every button.

## Layout
- Grid: 12 columns desktop, 4 mobile; gutter 24 / 16; margin `clamp(16px, 4vw, 64px)`; equal left and right edges.
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192 only.
- Radius: 8 for controls, 12 for surfaces, 999 for pills. Nothing else.
- One idea per screen. Numbers only on real sequences (the four-step story).

## Voice
Never write “AI-powered,” “revolutionary,” or emoji in product copy. No invented reviews, logos or metrics. Examples are marked as examples.
Do write: “Paste your website.” “It answers from your pages.” “If it does not know, it says so.”

## Motion
- expo.out for reveals, power4.inOut for transitions, power3.out for UI, none for scrub
- Durations: micro 0.25s, ui 0.5s, reveal 0.9–1.2s, page 1.0–1.4s
- One signature scene (the counter room, scroll-driven). Elsewhere: the hero entrance, one statement moment, hover and press feedback. Do not fade-up every section.
- Lenis `{ lerp: 0.1 }` on gsap.ticker; never under reduced motion
- Animate transform and opacity only
- Touch: no custom cursor, no magnetic buttons, no hover-only content
