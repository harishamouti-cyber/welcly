# Welcly implementation decisions

The supplied WELCLY-MASTER-BUILD.md takes precedence, followed by WELCLY-DESIGN.md and WELCLY-CLAUDE.md. Official assets are in public/brand. Unused logo directions are excluded.

Audience: a shop owner who wants their website to answer visitors. One primary task: paste their website, preview their clerk, put it on their site.

## Concept selection

| Territory | Idea and signature | Originality / fit / feasibility / portability |
| --- | --- | --- |
| Shop material | Open counter: the website and its clerk sit on opposite sides of one quiet counter. A visitor question opens its supporting source. | 4 / 5 / 5 / 1 |
| Name | A welcome book: pages turn into greetings. | 3 / 4 / 4 / 3 |
| Process | A source index: each answer returns to the page it came from. | 3 / 5 / 5 / 3 |

Selected: the open counter, already established in the supplied brand. Source citations borrow the useful detail of the index without adding another visual metaphor.

Idea: Your website can welcome visitors while you tend the shop.
Metaphor: A quiet, open shop counter.
Signature: A working chat paired with the exact source passage, not a decorative product mockup.
Emotion: Capable, calm, welcoming.
Motion verb: Open, then settle.
Screenshot: A large Newsreader headline above a URL field; a working clerk rests on a moss counter beside its source page.

## System

Exact supplied palette: paper #F3F5F2, ink #202820, mute #5C655D, line #D5DAD4, raised #FFFFFF, accent #3C5946, accent hover #2F4637. Newsreader is supplied and self-hosted. Inter is self-hosted. Spacing uses 4/8/12/16/24/32/48/64/96/128/192, radius 8 or 12. Twelve columns desktop, four mobile, 24/16 gutters. Fluid outside margin clamp(16px,4vw,64px).

Home composition:
```
brand                 how / pricing / example / sign in
-----------------------------------------------------
Your shop,             explanatory copy
ready to answer.       URL field + create
-----------------------------------------------------
quiet moss counter [shop source | working clerk]
-----------------------------------------------------
how it works      three successive ruled rows
-----------------------------------------------------
one clear promise           one $24 plan
-----------------------------------------------------
large wordmark               useful footer links
```

Mobile: single column; hero stays left aligned; URL form stacks; demo chat follows a compact source disclosure. Dashboard navigation becomes a wrapping top row. Chat stays fully usable on small screens.

GSAP matchMedia controls hero SplitText (1.1s expo.out, .09 stagger), the demo frame, fine-pointer button motion, and a light page entrance. Lenis lerp .1 uses GSAP's ticker, is absent under reduced motion, and only runs on marketing pages. Animate transform and opacity only. No fake load counter: the initial page renders immediately. A still idle state is intentional for a trusted shop tool. Native cursor stays visible. App pages have no theatrical effects.

Genericness check: no stock photos, decorative generated imagery, testimonials, fabricated metrics, gradients, identical feature cards, sparkle badges or fabricated chat screenshots. The sample is explicitly a fictional shop backed by real bundled source pages. The mark is the supplied open counter. Product UI, citations and the input form carry the design.

## Scope and operating assumptions

Supabase is the production database and magic-link provider. OpenRouter selects exact evidence from stored pages. Resend delivers lead notifications. Local mode uses an ignored JSON store for single-process development, with quoted source retrieval when model credentials are absent. Production refuses local persistence unless explicitly enabled for preview. Billing remains later as specified in the master plan; pricing does not pretend checkout is active. No accounts, API keys or deployment target were supplied.

Privacy and terms explain actual implemented behavior and are starter launch documents requiring the operator's contact details before a public launch. The fictional sample is named The Stillroom.
