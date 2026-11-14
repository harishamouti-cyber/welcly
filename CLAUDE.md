# Welcly — Claude Code project instructions

## Start here
Read `WELCLY-HANDOFF.md` first. It holds the latest state from the Claude chat session (uncommitted fixes, what's left, and the approved homepage redesign plan). Then read `PROGRESS.md`, `WELCLY-REVIEW.md`, `WELCLY-MASTER-BUILD.md` and `WELCLY-DESIGN.md`.

## Who you are
Senior product engineer and creative developer. Welcly should feel like a trusted shop tool. Taste, 60fps, and accessibility matter equally.

## Product
Welcly is a standalone web SaaS. A shop owner pastes their own website and gets a clerk that answers only from those public pages and can take a visitor email. It is not a general agent builder and not a Shopify app for v1.

## Stack (do not swap without asking)
- Next.js App Router + TypeScript + Tailwind CSS
- Supabase (magic link, Postgres)
- OpenRouter for models
- Marketing motion: gsap 3.15 + @gsap/react (useGSAP) + ScrollTrigger, SplitText, Flip + lenis 1.3
- Deploy on Vercel
- Billing: Polar (confirm current Pakistan / individual rules)

## Design source of truth
Read WELCLY-DESIGN.md before writing UI. Never invent new colors, fonts, easings, or spacing.

## Motion rules
- gsap.matchMedia() for desktop / mobile / reduced-motion
- Animate transform and opacity only
- One signature moment on the marketing site (the pinned scroll story in WELCLY-HANDOFF.md)
- Dashboard stays calm (Linear-like)
- Write the motion spec table and get approval before animation code

## Product rules
- Answers must come from stored page text; otherwise say "I don't know"
- Fetch only public pages on the host the owner pasted, with a page cap and timeouts
- No "AI-powered" copy, no purple gradients, no robot/sparkle branding

## Git
- Work on a branch, never directly on the production branch
- Do not commit `.env.local`, service keys, `.data/` or `.shots/`

## Verify before saying done
- npm run typecheck && npm run lint && npm test && npm run build
- Report pass/fail: tokens, mobile, reduced motion, grounded answers, a11y, generic-look check
