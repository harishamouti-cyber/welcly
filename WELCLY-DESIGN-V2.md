# Welcly design v2 — plan for approval

Draft 1 · 15 November 2026 · branch `design/world-class`

Nothing here is built yet. Approve (or change) this before any code, per the CLAUDE.md motion rule.

## What changes, in one paragraph

The counter goes. The homepage gets one signature idea that is Welcly and nobody else's: **your own pages come alive and answer.** Real paper sheets (your Shipping, Returns, FAQ pages) fan out in 3D, a visitor's question appears, one sentence on one sheet lights up, lifts off the paper and becomes the answer. Everything else on the page gets quieter, better typeset and more deliberate. The wait after pasting a link becomes a live "reading room" instead of a spinner. The dashboard gets a real home screen with numbers, conversations and sources.

## Rules changed from WELCLY-DESIGN.md (need your sign-off)

| Old rule | New rule |
|---|---|
| No 3D / WebGL | One WebGL scene on the homepage only (the paper sheets). Lazy-loaded, desktop only, static fallback. |
| One signature moment | Still one. The counter and the current pinned chat story merge into the single paper-sheets story. |
| Dashboard gets no new motion | Still calm. Only number count-ups and list fades (micro, 0.25s). |

Palette, fonts, spacing scale and easings stay exactly as they are.

## 1. Homepage

### 1.1 Section order (top to bottom)

| # | Section | Status | What it is |
|---|---|---|---|
| 1 | Hero | Rework | Headline + URL form stay. Right side gains a quiet stack of three paper sheets that tilt with the pointer. |
| 2 | **The pages come alive** | New (replaces counter + scroll story) | The signature moment, spec below. |
| 3 | "Not a chatbot builder" | Keep | Tighten spacing only. |
| 4 | A day at the counter | New | A horizontal timeline of one shop day: 09:12 a shipping question answered, 13:40 an unknown question → email captured, 18:05 owner adds an answer. Real UI fragments, not icons. |
| 5 | What it reads | New | A wall of real page types (Shipping, Returns, FAQ, About, Sizing, Contact) as paper sheets; hover lifts one and shows a sentence it would quote. |
| 6 | Questions marquee | Keep | Unchanged. |
| 7 | Honest limits | Rework | The six "No…" items become one large typographic list with strike-through reveals. Merges today's `limits` + `promise` + the "isn't on your page" line (three sections saying one thing → one). |
| 8 | One line of code | New | The embed snippet, large, with a live widget appearing on a miniature shop page as the line "pastes" in. |
| 9 | Clerk, not a chatbot | Keep | Comparison table. |
| 10 | Numbers + pricing | Keep | Merge the 0 / 1 / $24 counters into the pricing block. |
| 11 | Closing | Rework | Full-bleed moss, headline in SplitText, the paper sheets settle into a neat stack. |

Net: 5 new or reworked content sections, 3 redundant ones merged away. More to see, less repetition.

### 1.2 Signature moment — "The pages come alive" (motion spec)

Pinned, `scrub: 1`, about 400vh on desktop. WebGL for the sheets; all text is real DOM laid over them so it stays selectable and readable by screen readers.

| # | Beat | From → To | Scroll share | Ease | Mobile | Reduced motion |
|---|---|---|---|---|---|---|
| S1 | Sheets arrive | Stack of 5 sheets drops in, slight rotation settle | 0–12% | none (scrub) | Static stack fades in | Static stack |
| S2 | Sheets fan out | Stack → arc of 5, each titled (Shipping, Returns, FAQ, About, Visit) | 12–30% | none | 3 sheets, simple slide | Sheets shown in a row |
| S3 | Question appears | Visitor bubble types "Do you ship to Canada?" (SplitText chars) | 30–40% | none | Fade in | Shown |
| S4 | The clerk looks | A soft light sweeps across the sheets; non-matching sheets dim to 40% | 40–55% | none | Dim only | Matching sheet marked |
| S5 | Sentence found | Shipping sheet comes forward, camera pushes in, the sentence highlights left to right | 55–70% | none | Sheet scales up | Highlight shown |
| S6 | Sentence lifts | The sentence peels off the paper and travels into the chat as the answer, source tag attached | 70–85% | none | Fade across | Answer shown with source |
| S7 | Unknown question | New question; the light sweeps, finds nothing, sheets stay dim; clerk says "I don't know", email card slides to the owner | 85–100% | none | Fade in | Final state shown |

Performance guard: one Canvas, 5 planes with a paper texture, no post-processing, DPR capped at 1.75, mounted only near the section, unmounted after. Budget stays Lighthouse mobile ≥ 85, LCP < 2.5s, CLS < 0.1 (mobile never loads WebGL).

### 1.3 Supporting motion

| Element | Trigger | From → To | Duration | Ease |
|---|---|---|---|---|
| Hero sheets tilt | Pointer move (fine pointers) | rotateX/Y ±4° | 0.6s | power3.out |
| Section headings | Enter viewport | SplitText lines, yPercent 110 → 0, masked | 1.1s, stagger 0.09 | expo.out |
| Day-at-the-counter timeline | Horizontal scroll-linked track | x 0 → −(width) | scrub | none |
| "What it reads" sheet hover | Hover / focus | y −8, shadow in, quote fades in | 0.5s | power3.out |
| Limits strike-through | Enter viewport | line scaleX 0 → 1 per item | 0.5s, stagger 0.08 | power4.inOut |
| Embed line paste | Enter viewport | chars typed, then widget scales 0.9 → 1 | 0.9s | expo.out |
| Closing sheets settle | Enter viewport | arc → stack | 1.2s | expo.out |

### 1.4 Not looking "vibe coded" — hard rules for the build

- No bento grids, no icon-in-a-rounded-square feature cards, no gradient text, no glow blobs, no glassmorphism.
- No stock icon library look. Icons are drawn for Welcly at one stroke weight (1.3), matching the mark. If a set is needed, Phosphor Light, restyled, never default Lucide.
- Every illustration is real product UI or real paper, never abstract shapes.
- Type does the work: Newsreader at display sizes, tight tracking, hanging punctuation, real quotes and dashes.
- Asymmetric 12-column layouts; no section is "centered heading + three cards".
- Each section is screenshotted at 1440 and 390 and checked against this list before it ships.

## 2. The wait after pasting a link — "the reading room"

Today: a disabled button and a line of text for up to 60 seconds.

Proposed: the form expands into a full-width panel that shows the crawl **as it actually happens**. This needs the create endpoint to stream progress (one line of JSON per page read) instead of answering only at the end.

| Moment | What the owner sees |
|---|---|
| 0–2s | The URL lifts into a browser bar; "Opening yourshop.com". |
| While crawling | Each page found drops in as a paper sheet with its real title ("Shipping & returns", "FAQ"), newest on top. A counter: "6 pages read". |
| Every few seconds | A real sentence from a page just read fades through: "Found: 'We ship to Canada in 7–10 days.'" |
| Near the end | "Try asking: Do you ship to Canada?" — a suggested first question built from what it found. |
| Done | Sheets fold into the clerk; button becomes "Meet your clerk". |

If streaming fails or the site is blocked, it falls back to today's line and offers "Paste your content instead".

## 3. Dashboard

Chatbase's dashboard has: Playground, Activity (chat logs + leads), Analytics (chats, topics, sentiment), Sources, Settings. Ours should cover what a shop owner needs from that and be clearer, not bigger.

### 3.1 New structure

| Screen | Status | Contents |
|---|---|---|
| **Home** | New | Four numbers this week (questions asked, answered %, emails captured, unanswered), a 14-day sparkline of questions, "Needs you" list (newest unanswered + newest emails), top 5 questions asked. |
| **Conversations** | New | Every exchange, newest first: question, answer, source page, answered/unanswered tag. Filter: all / unanswered / with email. Click to see the full thread. |
| **Unanswered** | Exists (PR #10) | Add "Answer this" on each question that pre-fills the note editor. |
| **Knowledge** | New | Every page the clerk read: title, URL, last read, sentence count; owner notes and pasted content listed as sources too. Refresh button moves here. |
| **Visitor emails** | Exists | Add CSV export and "mark as replied". |
| **Preview** | Exists | Becomes "Try it": the clerk beside the page it is quoting from. |
| **Install** | Exists | Unchanged apart from styling. |
| **Settings** | Exists | Unchanged apart from styling. |

### 3.2 What we deliberately skip

Sentiment scoring, auto-topics by a model, confidence scores, multi-agent, flows. They are Chatbase's complexity, and a shop owner does not need them. "Top questions" is done by simple grouping of the question text.

### 3.3 Data needed

Conversations and Home need each exchange stored as a pair with its source page. Migration 003 (already written) adds `unknown`; one more small migration adds `source_url` and a `thread_id` to `messages`.

## 4. Build order (one piece per turn, each verified at 1440 and 390)

1. Signature moment: paper sheets (replaces counter + scroll story).
2. Hero rework + section heading motion.
3. New content sections: Day at the counter, What it reads, One line of code.
4. Merge the limits sections; closing.
5. Reading room (streaming crawl progress).
6. Dashboard Home + Conversations.
7. Dashboard Knowledge + polish of the existing screens.

PRs #10 and #11 should merge first so the dashboard work builds on them.

## Decisions I need from you

1. **Hero concept:** paper sheets ("the pages come alive") as described, yes or no?
2. **Rule changes** in the table at the top: accepted?
3. **Build order:** homepage first (steps 1–4), then reading room, then dashboard?
