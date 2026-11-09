# Welcly progress

Updated 9 November 2026. Read `WELCLY-MASTER-BUILD.md` first, then `WELCLY-DESIGN.md` and `WELCLY-CLAUDE.md`. This file is the handoff for the next build pass.

**Other-AI handoff:** paste `WELCLY-CRAWL-HANDOFF.md` (GitHub repo + Vercel project `welcly` + crawl/eval instructions). Do not “train” on the store list — deepen per-URL crawl/retrieval, then recreate clerks after deploy.

## Live

Production is deployed from this branch at https://welcly.vercel.app (Vercel project `welcly`, team `harisalfarees-6035s-projects`). Supabase project `agenthost new2 latest` (`kxprfommvwqtnwowtcer`) was restored and the Welcly schema is applied. OpenRouter is connected with the key already stored on the older agent-host project. `WELCLY_LOCAL_MODE` is `false`. `SUPPORT_EMAIL` is `harishamouti@gmail.com`.

Checked on the live site: the homepage loads, the sample clerk answers “Do you ship to Canada?” from the shipping page, and creating the sample shop returns a real slug.

Magic-link email uses the Supabase project’s existing Resend SMTP, which is still in Resend’s testing mode. Resend will only deliver to `harisalfarees@gmail.com` until a domain is verified at resend.com/domains and the Supabase sender address uses that domain. A sign-in link was sent to `harisalfarees@gmail.com`. Open it in the same browser. Draft clerks still work without signing in.

## Status

Week 1 from section 5 of `WELCLY-MASTER-BUILD.md` is implemented. The earlier commits on `main` had already carried the app through the week 2 embed/claim/settings work and the week 3 marketing pages. This branch fixed crawl discovery and added the visit-request toggle. Week 4 (paid checkout) is not started.

Nothing here has been exercised against a live Supabase project, a real OpenRouter key, or Resend. On 9 November 2026, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e` passed in local mode. The browser run created a sample clerk, checked a grounded answer and an unknown answer, saved an email lead and a visit request, and checked embed origin rules.

## Week 1 checklist

| Item                                                                               | State                                                                                                                          |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Homepage URL field and “Create my clerk”                                           | Done                                                                                                                           |
| Fetch the public homepage and a short list of same-host pages, then store the text | Done. Links now come from the whole page, including the menu. Page titles are no longer replaced by the site name.             |
| Magic-link sign-in, with a draft the owner can claim                               | Done in code. Sending the email needs a Supabase project. Local mode keeps the draft cookie and says sign-in is not connected. |
| Dashboard preview, public link, and embed snippet                                  | Done                                                                                                                           |
| Public chat at `/a/[slug]`                                                         | Done                                                                                                                           |
| Collect a visitor email for the owner                                              | Done. Delivery needs Resend plus a notify-to address. The lead is saved either way.                                            |
| Visit request as a toggle, not a second product                                    | Done. Off until the owner turns it on in Settings. It stores an email and a preferred time. It does not confirm a booking.     |

## Already in the repo beyond the first clerk

- Supabase migration, row-level security, service-role rate limits, and a 1,000 message monthly cap
- Draft claim cookie (7 days) and magic-link callback that attaches the draft shop
- Settings: name, greeting, “I don’t know” wording, clerk color, notify-to email, visit requests
- Embed script, origin check, and `frame-ancestors` for the shop site
- Marketing pages: home, how, pricing ($24, not charged), example, privacy, terms
- Official mark and wordmark. The app serves `public/brand/`. The same official files, without unused logo directions, are also in `brand/`.
- Unit tests for crawl safety, evidence, and visit requests. Browser tests in `tests/browser/product.spec.ts`

## Still missing

Do these in order.

1. **Owner accounts.** Create Supabase, OpenRouter, and (for owner email) Resend. Put the values in `.env.local` or the host. Never commit them. Names are in `.env.example`.
2. **Database.** In the Supabase SQL editor run `supabase/migrations/001_welcly.sql`, then `002_visit_requests.sql`. On a brand-new database, `001` already has `shops.visits_enabled` and `leads.kind`. `002` is safe to run anyway.
3. **Auth redirect.** Allow `https://YOUR_APP/auth/callback` and `http://localhost:3000/auth/callback`. Magic links must be opened in the same browser that created the draft, or the claim cookie will not be there.
4. **Real crawl check.** Create a clerk from a shop the owner is allowed to use. Confirm about, contact, shipping, FAQ, or hours pages were stored, and that a question the site does not answer says it does not know.
5. **OpenRouter check.** With `OPENROUTER_API_KEY` set, ask a question the pages can answer and one they cannot. The server only shows quotes that exist in that shop’s stored text. If the model fails, the clerk declines.
6. **Resend check.** Set `RESEND_API_KEY`, a verified `EMAIL_FROM`, and the shop’s notify-to address. Leave a visitor email and a visit request. Both should appear under Visitor emails, and the owner should get one email each.
7. **Deploy.** Import the repo on Vercel as Next.js, Node 22+. Set `NEXT_PUBLIC_APP_URL` to the real HTTPS origin and `WELCLY_LOCAL_MODE=false`. The JSON file store must not run on Vercel.
8. **Refresh a clerk.** There is no re-crawl. Changing the website means creating another clerk. The next product gap is a “read the site again” action on the same shop.
9. **Charge.** Week 4. Polar or Lemon Squeezy after checking current Pakistan and individual signup rules. Do not assume Stripe. The pricing page already says $24/month and that payment is not collected.
10. **Before public sign-up.** Fill `SUPPORT_EMAIL`, and replace the operator identity and retention notes in privacy and terms after a legal review.

## Environment

Copy `.env.example` to `.env.local`.

| Name                            | Required for                                      | Notes                                                                                                                            |
| ------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`           | Links, auth redirects, embed code, canonical URLs | No trailing slash. Local default is `http://localhost:3000`.                                                                     |
| `WELCLY_LOCAL_MODE`             | Local preview without Supabase                    | `true` uses ignored `.data/welcly.json`. Set `false` in production. Development also uses the file store when Supabase is unset. |
| `NEXT_PUBLIC_SUPABASE_URL`      | Auth and production data                          | Project URL.                                                                                                                     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Magic-link sign-in                                | Public anon key.                                                                                                                 |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server writes                                     | Server only. Never expose it to the browser.                                                                                     |
| `OPENROUTER_API_KEY`            | Model-selected quotes                             | Optional locally. Without it, keyword retrieval returns exact passages.                                                          |
| `OPENROUTER_MODEL`              | Model choice                                      | Default `openai/gpt-4o-mini`.                                                                                                    |
| `RESEND_API_KEY`                | Email the owner                                   | Optional. Leads are still saved and marked unconfigured.                                                                         |
| `EMAIL_FROM`                    | Resend from address                               | Verified domain, for example `Welcly <clerk@your-domain.com>`.                                                                   |
| `SUPPORT_EMAIL`                 | Privacy page contact                              | Shown only when set.                                                                                                             |

Accounts the owner must create: a Supabase project, an OpenRouter account, and a Resend account if owner notifications should actually send. Vercel is the intended host. Billing accounts come later.

## Run and verify

```sh
npm install
npm run typecheck
npm run lint
npm test
npm run build
WELCLY_LOCAL_MODE=true npm run start -- -p 3000
npm run test:e2e
```

Browser tests expect the app at `http://localhost:3000` and use the installed Chrome channel (`channel: "chromium"` in `playwright.config.ts`). They create a sample shop in local data. They do not call Supabase, OpenRouter, or Resend.

## Limits the next pass should not “fix” by widening scope

- Answers are exact stored quotes, not free model prose. Invented prices, hours, and policies are rejected on purpose.
- One shop per clerk. No teams, analytics suite, WhatsApp, live catalog, cart, checkout, or order tracking.
- Crawl stays on the host the owner pasted, with timeouts, a page cap, and a block on private addresses.
- Do not mix in `unused-` logo files or the generated directions image.
- Do not commit `.env.local`, service keys, `.data/`, or `.shots/`.
