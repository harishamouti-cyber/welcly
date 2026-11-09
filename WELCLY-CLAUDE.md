# CLAUDE.md / AGENTS.md / .cursor/rules/creative-dev.mdc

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
- Billing later: Polar or Lemon Squeezy (confirm current Pakistan / individual rules)

## Design source of truth
Read WELCLY-DESIGN.md before writing UI. Never invent new colors, fonts, easings, or spacing.

## Motion rules
- gsap.matchMedia() for desktop / mobile / reduced-motion
- Animate transform and opacity only
- One hero moment on the marketing site
- Dashboard stays calm (Linear-like)

## Product rules
- Answers must come from stored page text; otherwise say “I don’t know”
- Fetch only public pages on the host the owner pasted, with a page cap and timeouts
- One action in v1: collect visitor email for the owner
- No “AI-powered” copy, no purple gradients, no robot/sparkle branding

## Verify before saying done
- npm run build && npm run lint
- Report pass/fail: tokens, mobile, reduced motion, grounded answers, a11y, generic-look check
