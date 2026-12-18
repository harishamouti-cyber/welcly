---
name: Welcly
description: The shop chatbot that only says what your website says.
colors:
  welcly-blue: "#2D5BFF"
  welcly-blue-deep: "#2447D9"
  blue-tint: "#EEF2FF"
  blue-tint-line: "#C9D5FF"
  night-blue: "#6E8BFF"
  ink: "#1D1D1F"
  mute: "#6E6E73"
  paper: "#FCFCFA"
  stone: "#F3F1EC"
  hairline: "#E8E6E1"
  white: "#FFFFFF"
  studio-ink: "#141B2D"
  studio-mute: "#5B6478"
  studio-canvas: "#F5F7FB"
  studio-stone: "#EDF1F8"
  studio-hairline: "#E2E7F0"
  studio-night: "#0A0D14"
  studio-night-surface: "#121725"
  studio-night-line: "#222A3B"
  answered-green: "#1F8A4C"
  needs-look-orange: "#C2410C"
typography:
  display:
    fontFamily: "Cabinet Grotesk, Geist, Helvetica Neue, Arial, sans-serif"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Cabinet Grotesk, Geist, Helvetica Neue, Arial, sans-serif"
    fontWeight: 700
    letterSpacing: "-0.02em"
  studio-title:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "2rem"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 650
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
rounded:
  sm: "8px"
  md: "10px"
  card: "14px"
  panel: "16px"
  pill: "999px"
spacing:
  "1": "8px"
  "2": "16px"
  "3": "24px"
  "4": "32px"
  "5": "48px"
  "6": "64px"
  "7": "96px"
  "8": "128px"
components:
  button-marketing:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
  button-studio-primary:
    backgroundColor: "{colors.welcly-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 18px"
  button-studio-primary-hover:
    backgroundColor: "{colors.welcly-blue-deep}"
  button-studio-secondary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.studio-ink}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 18px"
  input-studio:
    backgroundColor: "{colors.white}"
    textColor: "{colors.studio-ink}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "8px 12px"
  nav-item-current:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.welcly-blue-deep}"
    rounded: "{rounded.sm}"
    height: "36px"
  chip-selected:
    backgroundColor: "{colors.welcly-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    height: "32px"
  card-studio:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "24px"
---

# Design System: Welcly

## Overview

**Creative North Star: "The open counter"**

Welcly is a shop's own website, answering across a quiet counter. Every answer can be traced to the sentence on the shop's page it came from, so the design leads with the real product working (a chat and its source) rather than decoration. Blue and white are the brand's two colours everywhere; the owner has asked that they never change.

The product has two surfaces with one brand. The **marketing site** persuades: warm paper ground, Cabinet Grotesk headlines at 800, ink buttons with an arrow, Welcly blue reserved for highlights, links and the logo dot. **Studio** (the owner's dashboard) operates: a calm, Linear-like tool in crisp blue and white, where Welcly blue is the colour of every main action and every selected state.

The owner has rejected, and does not want again: homemade 3D brand objects, editorial "book" layouts, dark stock-film heroes, purple gradients, sparkle or robot branding, and "AI-powered" copy.

**Key Characteristics:**
- Two colours carry the brand: Welcly blue (#2D5BFF) and white.
- Proof over decoration: real chats, real source sentences, never fabricated screenshots or metrics.
- Calm in the tool, one signature moment on the marketing site.
- Plain words: no eyebrow labels, no "A · B" strings, "…" not "...".

## Colors

One saturated blue on white and near-white grounds; everything else is a neutral that leans warm on marketing and cool in Studio.

### Primary
- **Welcly Blue** (welcly-blue): the brand. Studio main buttons, the current page, count badges, selected chips and tabs, focus rings, the logo dot, links and highlights on marketing pages. Shopper chat bubbles.
- **Deep Welcly Blue** (welcly-blue-deep): hover for blue buttons, and the text colour for blue words on a blue tint (6.3:1 on blue-tint), so small type stays readable.
- **Blue Tint** (blue-tint) with **Blue Tint Line** (blue-tint-line): selected backgrounds and their hairlines: the current menu item, the open conversation, chosen choice cards, the draft claim panel.
- **Night Blue** (night-blue): the accent in Studio dark mode, where #2D5BFF is too dark to read as text. Buttons stay #2D5BFF with white text in both themes.

### Neutral
- **Ink** (ink) and **Mute** (mute): marketing text and secondary text.
- **Paper** (paper), **Stone** (stone), **Hairline** (hairline): marketing grounds and rules. No pure black or white ground on marketing pages.
- **Studio Ink** (studio-ink) and **Studio Mute** (studio-mute, 5.5:1 on the canvas): Studio text, a blue-black and a cool grey.
- **Studio Canvas** (studio-canvas): the work area behind Studio cards, white with a faint blue cast. **Studio Stone** (studio-stone): placeholders, tags. **Studio Hairline** (studio-hairline): every Studio border.
- **White** (white): Studio cards, the top bar, the menu and the preview column.
- **Studio Night** (studio-night), **Night Surface** (studio-night-surface), **Night Line** (studio-night-line): Studio dark mode, a blue-black rather than neutral black.

### Status
- **Answered Green** (answered-green): checks that passed, "Mae answered this", the live dot.
- **Needs-a-look Orange** (needs-look-orange): a failed check or something to review. Never red for ordinary states.

### Named Rules
**The Blue Means Act Rule.** In Studio, solid Welcly blue marks what you can do or what is chosen: the main button, the current page, the selected filter. It is never decoration.

**The Preview Is Honest Rule.** The chatbot preview inside Studio keeps the public widget's own colours (and the shop's brand colour), so the owner sees exactly what visitors see.

## Typography

**Display Font:** Cabinet Grotesk (self-hosted variable, ITF Free Font License), marketing headings only.
**Body Font:** Geist (self-hosted variable), everything else, and every heading inside Studio.

**Character:** a confident, slightly quirky grotesk for the brand's voice, paired with a precise neutral sans for the work.

### Hierarchy
- **Display** (Cabinet 800, fluid up to 6rem, 1.05, -0.03em): marketing h1 and h2.
- **Headline** (Cabinet 700, -0.02em): marketing h3.
- **Studio title** (Geist 650, 2rem, 1.15, -0.03em): one per Studio page. Fixed size, not fluid.
- **Title** (Geist 650, 1.125rem): section headings in Studio; card headings are 15.5px 600.
- **Body** (Geist 400, 14.5px in Studio, 1.55): page intros at 15px in mute, prose kept to about 62ch.
- **Label** (Geist 500, 13px): small notes, chips, filters, menu group names (11.5px 600).

### Named Rules
**The No Eyebrow Rule.** Nothing sits above a page title. The heading carries its own weight.

**The Tabular Numbers Rule.** Counts, badges and stats use tabular numerals.

## Layout

Marketing pages use a fluid outside margin of clamp(16px, 4vw, 64px) on the 8px spacing scale.

Studio is a three-column frame at desktop width: a 240px white menu, the work area, and a 400px white preview column (from 1241px wide; Settings and Embed drop the preview and use up to 1240px). The top bar is 56px, solid white, and sticky. The menu and preview stay in view while the work scrolls. Work padding is 36px top, clamp(24px, 3.4vw, 56px) sides.

On phones (700px and below) the menu becomes a bottom tab bar (Home, Inbox, Leads, Knowledge, More), stats wrap to two columns, and nothing scrolls sideways at 390px.

## Elevation & Depth

Flat by default, with one soft lift. Studio cards carry a quiet two-layer shadow so white reads against the canvas; only "Your next step" gets the stronger lift, because it is the one thing to do. Marketing surfaces are mostly flat hairline cards.

### Shadow Vocabulary
- **Card** (`box-shadow: 0 1px 2px rgb(20 27 45 / 0.04), 0 2px 8px -2px rgb(20 27 45 / 0.05)`): every Studio card, the stats row, the date switch.
- **Lift** (`box-shadow: 0 1px 2px rgb(20 27 45 / 0.05), 0 8px 24px -8px rgb(20 27 45 / 0.12)`): "Your next step" only.
- **Focus ring** (`box-shadow: 0 0 0 4px rgb(45 91 255 / 0.18)` with a 2px blue outline): buttons and fields on keyboard focus.

### Named Rules
**The One Lift Rule.** Only one card per page pulls the eye with a stronger shadow. Depth shows hierarchy, never decoration.

## Shapes

Gently rounded, never pill-shaped buttons. Fields and buttons are 10px, menu items 8px, Studio cards 14px, larger panels 16px. Chips, filters and status pills are full pills. Borders are 1px hairlines; there is never a coloured bar down one side of a box.

## Components

### Buttons
- **Shape:** gently rounded (10px), auto width, never full-width.
- **Studio primary:** Welcly blue, white 14px 600 text, 40px tall, 0 18px padding, a 1px soft shadow and a faint inner highlight.
- **Hover / Focus:** deep blue on hover in 150ms; a blue outline plus a soft blue ring on keyboard focus; presses scale to 0.98.
- **Secondary:** white with a hairline and ink text; hover tints the background and moves the border toward blue.
- **Disabled:** a pale blue fill with white text; no opacity fade.
- **Marketing:** ink with an arrow, radius 10; blue stays for highlights and links.

### Chips
- **Style:** white pills with a hairline and 13px 500 text (inbox filters, Settings sections).
- **State:** selected is solid Welcly blue with white text. The date range switch uses the blue tint instead, inside one white pill.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** white on the Studio canvas.
- **Shadow Strategy:** the Card shadow (see Elevation).
- **Border:** one Studio hairline.
- **Internal Padding:** 24px (20px for compact lists). No cards inside cards; figures inside a card are split by hairlines.

### Inputs / Fields
- **Style:** white, 40px tall, 10px radius, a hairline slightly darker than the card's, 14.5px text, a cool grey placeholder.
- **Focus:** the border turns Welcly blue with a soft blue ring.
- **Selects:** native appearance removed, with a drawn chevron in mute.

### Navigation
- **Studio menu:** 36px items, 13.5px 500, an 18px Phosphor icon in mute. Hover tints the row. The current page is a blue-tint pill with deep-blue 600 text and the icon's fill weight in blue. Counts are solid blue badges.
- **Top bar:** wordmark left; status pill (Draft in blue tint, Live with a green dot), "Jump to ⌘K", theme switch and "Open Mae ↗" right.
- **Phones:** a bottom tab bar with the same blue current state.

### Inbox
The signature Studio component: a list of conversations beside the open chat. The open row is a blue-tint pill. Shopper messages are solid blue bubbles and the chatbot's are white with a hairline, each with one tail corner. While a chat loads, three placeholder bars breathe in its shape. "Mae answered this" is a green-tinted line, and the reply form folds behind a blue chevron.

### Motion
One easing for the whole product, cubic-bezier(0.16, 1, 0.3, 1), at 150ms (feedback), 280ms (settle) and 520ms (reveal). Only transform and opacity animate. Studio is calm: content rises 6px over 220ms on a page change, folded sections settle open, and the next-step bar fills once. Everything is off under prefers-reduced-motion.

## Do's and Don'ts

### Do:
- **Do** keep blue and white as the brand: Welcly blue (#2D5BFF) on white and near-white.
- **Do** use solid blue for the one main action on a Studio card and for whatever is selected.
- **Do** put blue text on a blue tint in the deeper blue (#2447D9) so it stays above 4.5:1.
- **Do** show proof: a real answer beside the sentence it came from.
- **Do** give every Studio control at least 24px of tap height and a visible blue focus ring.

### Don't:
- **Don't** use purple gradients, gradient text, sparkle or robot imagery, or "AI-powered" copy.
- **Don't** build homemade 3D brand objects or decorative generated imagery.
- **Don't** put a label or eyebrow above a page title, or write facts as "A · B" strings.
- **Don't** nest cards, or add a coloured bar down one side of a box.
- **Don't** add page-load choreography, scroll effects or a custom cursor in Studio.
- **Don't** restyle the chatbot preview with Studio colours.
