# Welcly handoff from Claude chat — 14 November 2026

Read this first, then `PROGRESS.md`, `WELCLY-REVIEW.md`, `WELCLY-MASTER-BUILD.md` and `WELCLY-DESIGN.md`.
The design reference is Haris's Awwwards playbook (the PDF "Awwwards-Level Sites with AI: Haris's Playbook"). Its rules are summarised below.

## 1. Already done in the chat session (not yet committed to git)

Code fixes, saved into this folder:
- `src/lib/answers.ts`: narrower hand-off and order-tracking patterns ("Can I order 2 mugs?" and "2-person tent" are answered again). If OpenRouter fails, the clerk falls back to the verified keyword quotes instead of "I don't know".
- `src/lib/store.ts`: re-crawl upserts the new pages first, then deletes stale ones, so a failed write never empties a clerk.
- `src/lib/origins.ts` (new), `src/app/api/embed/[slug]/route.ts`, `src/proxy.ts`: the widget and `frame-ancestors` allow both `www.` and the bare domain.
- `src/lib/crawler.ts`: 50s overall crawl budget (Vercel limit is 60s). The currency comes from the store's own page (`detectCurrency`, `formatPrice`), and an unknown currency is shown as a bare number, never `$`.
- `tests/clerk.test.ts`: new tests for the above.
- `WELCLY-REVIEW.md`: a summary of the fixes.

**First tasks in Claude Code:**
1. Run `npm run typecheck && npm run lint && npm test && npm run build`. The chat could not run the full suite (no packages there), and only tested `answers.ts`, `origins.ts` and the crawler's pure functions. Fix anything that fails.
2. Commit on a new branch, e.g. `fix/review-2026-11-14`.

## 2. Still to do (product)

In order:
1. **Resend domain.** It's in testing mode, so mail only reaches harisalfarees@gmail.com. Haris verifies a domain, then sets `EMAIL_FROM` and the Supabase SMTP sender.
2. **Merge** `cursor/week-1-clerk-2ca1` into `main`.
3. **Week 4 billing:** a 7-day trial, then $24/month through Polar, with clerks blocked after the trial if unpaid.
4. **"Questions I couldn't answer" inbox** in the dashboard. The `messages` table already stores them.
5. **"Add an answer" owner notes.** A short owner-written fact the clerk may quote, stored as a source page titled "Owner notes".
6. **"Refresh my clerk" button** in Settings, calling the existing `POST /api/shops` with `{ url, slug, allowed: true }`.
7. **Weekly owner email digest.**
8. **Paste-your-FAQ fallback** for sites that block the crawler or only render with JavaScript.
9. Error tracking (Sentry) and analytics (Plausible or Umami).

## 3. Homepage redesign — Apple-style, using the playbook

Haris wants an Apple-like feel. The decision is to keep the Welcly brand (moss and paper palette, Newsreader + Inter) and borrow Apple's *motion* techniques, not its look.

Playbook rules that apply: lead with the product, one signature interaction, conversion within one scroll, usability is 30% of the jury score, transform and opacity only, `gsap.matchMedia()` for desktop / mobile / reduced motion, Lighthouse mobile 85+, LCP < 2.5s, CLS < 0.1.

**Add (playbook feature IDs):**
- **F05 + F09/F10 pinned scroll story (the signature moment), built from DOM UI, not video:**
  1. A shop site slides in.
  2. The clerk "reads" Shipping, Returns and FAQ (the pages flip).
  3. A visitor asks "Do you ship to Canada?"
  4. The exact sentence highlights on the shipping page, lifts off and lands in the chat with its source.
  5. An unknown question gets "I don't know — leave your email", and an email card slides to the owner's inbox.

  Use ScrollTrigger pin + scrub: 1. On mobile, a shorter non-pinned version. Under reduced motion, static frames.
- **F12 + F31:** decoding status text in the URL form while crawling ("Reading /shipping… /returns…").
- **F11:** a marquee of real shopper questions that speeds up with scroll velocity.
- **F14:** big statement screens with counters ("0 invented prices", "1 line of code", "$24 a month").
- **F34:** the background shifts from paper to moss when entering the demo.
- **F20:** smart header that hides on scroll down.
- **F16:** magnetic effect on the main CTA only, desktop fine pointer only.
- **F21:** View Transitions API between marketing pages.
- **F01:** cut the preloader to about 1s, first visit only. It was still at 33% after 3s on the live site.
- **F35:** on-brand 404 page.

**Leave out:** 3D/R3F, particles, shader backgrounds, sound, physics, WebGL image distortion, draggable gallery, theme toggle, custom cursor. Dashboard and app screens get no new motion.

**Process (from the playbook):**
1. Write the motion spec table (element, trigger, from → to, duration, easing, stagger, scroll start/end, mobile, reduced motion) and get Haris's approval *before* any animation code.
2. Build one section per turn on a branch (`design/apple-style-home`).
3. After each section, screenshot at 1440px and 390px, list 3 things that look generic and fix them.
4. Run `npm run build && npm run lint` and a Lighthouse mobile check before calling it done.
