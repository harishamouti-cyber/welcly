# Welcly — the reading room (spec for approval)

Draft 1 · 15 November 2026 · branch `design/world-class`
Builds on `WELCLY-DESIGN-V2.md` §2. No code is written until you approve this.

## 1. Why

Today, after an owner pastes their link, they get a disabled button and a fake line ("Reading /shipping") that cycles through made-up paths for up to 50 seconds (`create-clerk.tsx`). It's the first time the product touches *their* shop, and right now it hides that.

The reading room shows the crawl **as it really happens**: every page the clerk reads, its real title, and one real sentence it found. By the end, the owner has seen proof that the clerk reads only their pages — before they've even met it. Nothing shown is invented; if a page is not read, it is not shown.

## 2. What the owner sees

The form does not navigate away. On submit, the URL row grows into a full-width panel in place ("the room"), using GSAP Flip so it feels like the same object opening, not a new screen.

```
┌──────────────────────────────────────────────────────────────┐
│ ● ● ●   stillroom.example                       Cancel       │  ← the URL row, now a browser bar
│ ───────────────────────────────────────────────────────────  │  ← hairline progress (scaleX)
│                                                              │
│  Reading your shop.                         6  pages read    │  ← display serif · odometer
│                                                              │
│  ┌ /shipping ───────────────────────────────────────────┐    │
│  │ Shipping & delivery                                  │    │  ← newest on top
│  │ “We ship across the United Kingdom and to Canada.”   │    │  ← verbatim sentence from that page
│  └──────────────────────────────────────────────────────┘    │
│  ┌ /pages/faq ─ Questions                              ┐     │
│  ┌ / ─ The Stillroom                                   ┐     │  ← older rows collapse to one line
│                                                              │
│  Try asking:  “How much is UK delivery?”                     │  ← appears near the end
│                                                              │
│                                     [ Meet your clerk → ]    │  ← on done
└──────────────────────────────────────────────────────────────┘
```

| State | Trigger (real event) | Copy |
|---|---|---|
| Opening | request sent | "Opening stillroom.example" |
| Reading | first `page` event | "Reading your shop." + odometer "1 page read" |
| Found | `page` event that has a `found` sentence | the newest row shows the sentence in quotes |
| Products | `catalog` event | row "Products · 48 items" (count only, no sentence) |
| Suggest | `suggest` event | "Try asking: “…”" |
| Ready | `done` event | "Your clerk has read 9 pages." + **Meet your clerk** (focused) |
| Partly read | `done` with `skipped > 0` | adds a muted line: "3 pages didn't open. You can add them later." |
| Can't read | `error` event or the stream breaks | the room closes back to the form; the error shows under it, with "Try a page like /shipping or /faq" and "Start with our sample shop" |
| Cancelled | owner presses Cancel | the request is aborted, the room closes, the URL is kept in the field |

**Paste fallback:** "Paste your content instead" needs the paste flow from PR #11 (`feat/refresh-and-paste`). Until that merges, "Can't read" offers only the sample shop and a retry.

## 3. The data (one line of JSON per event)

`POST /api/shops` with `Accept: application/x-ndjson` streams events. Without that header it answers exactly as today, so refresh in the dashboard and the existing tests don't change.

```jsonc
{"type":"open","host":"stillroom.example"}
{"type":"page","n":1,"path":"/","title":"The Stillroom","found":null}
{"type":"page","n":2,"path":"/shipping","title":"Shipping & delivery","found":"We ship across the United Kingdom and to Canada."}
{"type":"skip","path":"/pages/about"}
{"type":"catalog","count":48}
{"type":"suggest","question":"How much is UK delivery?"}
{"type":"done","slug":"the-stillroom-1a2b3c4d","pages":9,"skipped":1}
// or
{"type":"error","message":"We could not find enough readable text. Try a public about, shipping, or FAQ page."}
```

- **Crawler:** `crawlSite(url, shopId, onProgress?)` gets an optional callback. Same limits as today (12 candidates, batches of 3, 38s crawl budget, 50s deadline, same-host public pages only). No new fetches.
- **`found` sentence:** picked by a pure function `pickFound(text)`. It takes the first sentence, copied word for word from the stored page text, that is 40–140 characters and mentions something a shopper asks about (delivery, shipping, returns, refund, price, days, open, size, made). If none qualifies, `found` is `null` and the row shows the title only. It is never rewritten or summarised.
- **Suggested question:** `suggestQuestion(pages)` is rule-based, not a model call. If a FAQ page has a line ending in "?", that line is used verbatim. Otherwise it uses a fixed question for the first matched page type (shipping → "How much is delivery?", returns → "Can I return something?", products → "What do you sell?"). It is only sent when the matching page was actually read, so the clerk can answer it.
- **Cookie:** the draft cookie must be set before the stream starts, so the route creates the id and token first and puts `Set-Cookie` on the streaming response. The cookie only works for a shop that was actually saved, so it is harmless if the crawl fails.
- **Cancel:** the client aborts the fetch. The route checks `req.signal` between batches and stops crawling; nothing is saved.
- **Rate limit, origin check, consent checkbox:** unchanged.

## 4. Motion spec

Eases are only from the existing set: reveals `expo.out`, swaps `power4.inOut`, hovers `power3.out`. Only transform and opacity animate.

| Element | Trigger | From → To | Duration / stagger | Ease |
|---|---|---|---|---|
| URL row → browser bar | submit | Flip from the row's box to the panel's top bar; panel body opacity 0 → 1 | 0.6s, body +0.15s | power4.inOut |
| Hairline progress | each `page` / `skip` event | scaleX to `handled / candidates` | 0.6s | expo.out |
| Heading "Reading your shop." | first `page` | masked line reveal, yPercent 110 → 0 | 0.9s | expo.out |
| Odometer | each `page` | digit column rolls to the new count (reuses the pricing odometer) | 0.6s | expo.out |
| New page row | each `page` (queued, see below) | y 16 → 0, opacity 0 → 1; the row below collapses to one line (height via Flip) | 0.5s | expo.out / power4.inOut |
| Found sentence | with its row | characters' opacity 0 → 1, as on the hero chat | 0.012s per character | none |
| Skipped page | `skip` | not shown as a row; only counted in the hairline | — | — |
| "Try asking" | `suggest` | y 8 → 0, opacity 0 → 1 | 0.5s | expo.out |
| Meet your clerk | `done` | scale 0.96 → 1, opacity 0 → 1; receives focus | 0.5s | expo.out |
| Leaving | button pressed | page curtain (existing) to `/dashboard/{slug}` | 0.35s | power4.inOut |
| Close on error / cancel | event | Flip back from panel to the URL row | 0.5s | power4.inOut |

**Pacing:** pages arrive in bursts of three. The client queues them and shows at most one new row every 0.6s so each one can be read. The queue never holds a row more than 1.8s after it arrived, and "done" waits only for the queue to empty. No step is faked or lengthened beyond that.

## 5. Phones, reduced motion, accessibility

- **Phones:** same panel, full width, under the hero heading. Up to 4 rows visible; older ones drop off the bottom. Same motion, no Flip height animation (rows simply appear).
- **Reduced motion:** no Flip, no typing, no odometer roll. Rows and numbers appear instantly; the queue still paces at 0.6s so the list is readable.
- **Screen readers:** the panel has `role="status"` and `aria-live="polite"`, but it announces at most every 3 seconds ("4 pages read. Found on Shipping: …"), never every event. The page list is an `ol`. On done, focus moves to **Meet your clerk**. Cancel is a real button and Esc triggers it.
- **Dashboard:** the same component is used on `/dashboard` (the "add another shop" form). It works the same there.

## 6. Files

- `src/lib/crawler.ts`: `onProgress` callback; `pickFound`, `suggestQuestion` (pure, exported, unit-tested).
- `src/app/api/shops/route.ts`: NDJSON branch, Set-Cookie before streaming, `req.signal` checks.
- `src/components/reading-room.tsx` (new): the panel, the queue and the motion.
- `src/components/create-clerk.tsx`: opens the room on submit; remove the fake `readPaths` cycle.
- `src/app/globals.css`: `/* Reading room */` block, existing tokens only.
- `tests/`: `pickFound`, `suggestQuestion`, an NDJSON line parser, and the "no header → old JSON" path.

## 7. Decisions for you

1. **Approve this spec**, or change beats.
2. **In place or full screen?** Default: in place (the form grows into the room). Alternative: a full-screen layer, which is more dramatic but hides the page.
3. **On done: wait for a click or go to the dashboard by itself?** Default: wait for **Meet your clerk**, so the owner can read what was found.
4. **Paste fallback:** merge PR #11 first, or ship the reading room now with "sample shop / retry" only and add paste later? Default: ship now, add paste after #11.

## 8. As built (approved with the defaults: in place, wait for a click, paste after PR #11)

- `crawler.ts`: `crawlSite(url, id, { onProgress, signal })` reports `open`, `plan` (home + candidates + catalog), `page`, `skip` and `catalog`. `pickFound` and `suggestQuestion` are pure and unit-tested. Suggested questions must start like a shopper's question (Do / Can / How much…), so page headings such as "How can we help?" are skipped.
- `api/shops/route.ts`: NDJSON when the request sends `Accept: application/x-ndjson`; the old JSON answer otherwise (checked with curl). The draft cookie is on the response headers before streaming. Errors arrive as an `error` line.
- `reading-room.tsx` + `create-clerk.tsx`: as in §2 and §4. Every reveal uses `gsap.fromTo`, because React's development double-run leaves `gsap.from` stuck at its start values.
- Deviations: closing on error or Cancel is instant, not a reverse Flip. **Meet your clerk** is a normal link to the dashboard, without the page curtain (the curtain only covers marketing pages). Desktop shows up to 6 rows, phones 4.
- Checked: sample shop at 1440 and 375, Esc to cancel, a blocked address returning an `error` line, and a real public Shopify shop streaming 13 pages and 97 products in 7 seconds. Not checked: the error message in the browser UI (only the stream), reduced motion in a browser, a real phone.
