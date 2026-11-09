# Welcly — paste this to another AI (GitHub repo + deploy target)

**You do not train 100 stores.** Welcly answers from each shop’s own crawl snapshot. The store list is for testing quality, not fine-tuning.

Copy everything inside the box below into Claude / ChatGPT / Cursor / another coding agent.

---

## PASTE START

```
You are a coding agent working on an EXISTING GitHub repo. Do not start a new project. Do not invent a different stack. Clone / open this repo and change the code in place, then deploy to the existing Vercel project.

============================================================
GITHUB REPO (source of truth)
============================================================
Repo: https://github.com/harishamouti-cyber/welcly
Owner: harishamouti-cyber
Default branch: main
Working branch for this work: cursor/week-1-clerk-2ca1 (or create cursor/<short-name>-2ca1 off main / this branch)
Clone:
  git clone https://github.com/harishamouti-cyber/welcly.git
  cd welcly
  git checkout cursor/week-1-clerk-2ca1
  npm install

Read these files FIRST, in order:
1. WELCLY-MASTER-BUILD.md
2. WELCLY-DESIGN.md
3. WELCLY-CLAUDE.md
4. PROGRESS.md
5. README.md
6. DESIGN.md
7. This handoff (WELCLY-CRAWL-HANDOFF.md)
8. .env.example

Code to change for store-specific answers:
- src/lib/crawler.ts
- src/lib/answers.ts
- src/app/api/shops/route.ts
- tests/clerk.test.ts
Update PROGRESS.md after you ship.

============================================================
WHAT WELCLY IS
============================================================
No-code shop AI clerk SaaS:
Owner pastes a public store URL → app crawls public pages → stores text per shop → shoppers chat and get answers ONLY from that shop’s stored text → optional email / visit lead capture → share link + embed.

Stack (do not replace):
- Next.js App Router
- Supabase (auth + DB) OR local .data file store when WELCLY_LOCAL_MODE=true
- OpenRouter for evidence selection (quotes must still exist in stored text)
- Vercel hosting

Hard rules:
- SSRF-safe crawl only
- Never commit secrets
- Never invent product / policy facts
- Server-side quote validation against page text
- If the shop’s pages do not contain the answer → honest “I don’t know”
- Out of scope: cart, order tracking, multi-agent builder, billing/checkout, fine-tuning a model on many stores

============================================================
THE REAL PROBLEM (NOT TRAINING)
============================================================
Wrong: “Train the AI on 100 stores so it knows every shop.”
Right: Each pasted URL must crawl THAT store deeply enough that retrieval finds real product + policy text.

Why shoppers get empty / useless answers:
1. Crawl only got policies / about, not products / collections
2. JS-heavy sites hide product grids from HTML fetch
3. Keyword mismatch (shopper says “lipstick”, page says “Lip Kit”)
4. Old clerk snapshot created before crawl fixes — owner must recreate the clerk after deploy
5. Page / product / time caps too tight

Already started in repo:
- Nav link discovery for shipping/about/FAQ/collections/products
- Shopify /products.json + collection products.json → synthetic Products page
- Stem aliases (lipstick → lip)
- Slightly looser retrieve scoring
- maxDuration 60s on create shop

Push further:
- More product JSON pages + more collection handles
- Bounded crawl of top product detail URLs
- Richer productLine (type, tags, options)
- More shopper-language aliases
- Optional owner “read the site again” re-crawl (same SSRF rules)
- Keep evidence validation STRICT

============================================================
DEPLOY TARGET (existing — do not create a new project)
============================================================
Live app: https://welcly.vercel.app
Vercel team slug: harisalfarees-6035s-projects
Vercel team id: team_9sNBkVzqZ6cGFlZCXHHvcKWe
Vercel project name: welcly
Vercel project id: prj_KOIUn4Iop76McOk5n1EUT5H4kErK

Deploy instructions:
1. Commit + push to GitHub on the working branch (repo already linked to Vercel project `welcly`).
2. Vercel auto-deploys from the linked GitHub repo. Prefer production deploy to welcly.vercel.app after checks pass.
3. If using Vercel CLI / MCP: deploy THIS project only (`welcly` / prj_KOIUn4Iop76McOk5n1EUT5H4kErK), team harisalfarees-6035s-projects. Do not create a second Vercel project.
4. Production env must keep:
   - WELCLY_LOCAL_MODE=false
   - NEXT_PUBLIC_APP_URL=https://welcly.vercel.app
   - Existing Supabase + OpenRouter keys already on the project (do not wipe them)
5. After deploy: recreate test clerks (old snapshots stay thin). Paste store URL again on https://welcly.vercel.app

Supabase (already set up — do not recreate unless broken):
- Project ref: kxprfommvwqtnwowtcer
- Schema: supabase/migrations/001_welcly.sql then 002_visit_requests.sql
- Support email: harishamouti@gmail.com
- Magic-link SMTP is Resend test mode: only delivers to harisalfarees@gmail.com until a domain is verified

Env names (values already on Vercel — never print secrets in chat/commits):
NEXT_PUBLIC_APP_URL
WELCLY_LOCAL_MODE
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
OPENROUTER_API_KEY
OPENROUTER_MODEL
RESEND_API_KEY
EMAIL_FROM
SUPPORT_EMAIL

============================================================
ACCEPTANCE
============================================================
Local:
  npm run typecheck
  npm run lint
  npm test
  npm run build

Live smoke after deploy + NEW clerk create:
1. Paste https://kyliecosmetics.com → ask “lipstick” / “lip kit” → real Lip Kit / lip product lines from that store
2. Ask shipping / returns → store-specific quote if those pages exist
3. Ask something not on the site → clear grounded refusal, no crash, no invented SKUs
4. Shop A answers never leak Shop B text

============================================================
EVAL STORE LIST (regression / scoring ONLY — NOT training data)
============================================================
For each URL: create clerk OR dry-run crawl; ask 1 policy, 1 product/category, 1 edge (“order status?” must refuse). Score pass/fail. Do not fine-tune on this list.

Beauty: kyliecosmetics.com, glossier.com, rarebeauty.com, fentybeauty.com, charlottetilbury.com, theordinary.com, sephora.com, cultbeauty.com, colourpop.com, milkmakeup.com, tower28beauty.com, saiehello.com, danessa-myricks.com, elfcosmetics.com, nyxcosmetics.com, morphe.com, anastasiabeverlyhills.com, benefitcosmetics.com, urbandecay.com
Fashion: allbirds.com, everlane.com, uniqlo.com, zara.com, hm.com, gap.com, nike.com, adidas.com, lululemon.com, patagonia.com, reformation.com, asos.com, fashionnova.com, prettylittlething.com, shein.com, gymshark.com, outdoorvoices.com, rothys.com, bombas.com
DTC/Shopify-friendly: brooklinen.com, awaytravel.com, mvmt.com, ruggable.com, casper.com, purple.com, nativecos.com, drsquatch.com, hims.com, hers.com, liquid-iv.com, olipop.com, drinkag1.com, ritual.com, ourplace.com, carawayhome.com, materialkitchen.com, greatjonesgoods.com
Home: westelm.com, cb2.com, ikea.com, wayfair.com, crateandbarrel.com, potterybarn.com, anthropologie.com, williams-sonoma.com, surlatable.com
Food: thrivemarket.com, butcherbox.com, hellofresh.com, blueapron.com, tradecoffee.com, drinkhint.com, spindrift.com, peets.com
Jewelry/accessories: mejuri.com, gorjana.com, pandora.net, tiffany.com, kendra-scott.com, baublebar.com, warbyparker.com
Wellness/outdoor: rei.com, backcountry.com, yeti.com, hydroflask.com, stanley1913.com, golde.co, moonjuice.com, seed.com, curology.com, prose.com, functionofbeauty.com, briogeohair.com, livingproof.com, ouai.com, patternbeauty.com
Indie extras: tentree.com, kotn.com, outerknown.com, taylorstitch.com, asket.com, peachandlily.com, goodmolecules.com, biossance.com, youthtothepeople.com

(Use https:// and skip domains that are down, geo-blocked, or bot-blocked. Prefer Shopify-like stores when big brands block crawlers.)

============================================================
DELIVERABLES
============================================================
1. Code fixes in crawler + answers (+ tests)
2. Commit + push to GitHub harishamouti-cyber/welcly
3. Deploy / confirm production on https://welcly.vercel.app (project welcly)
4. Update PROGRESS.md: what changed, recreate-clerk note, smoke results
5. Short report: which eval stores passed / failed and why (crawl miss vs retrieve miss vs bot block) — NOT a trained model

Begin by reading the repo files listed above, then improve crawl/retrieval, test, push, deploy to the existing Vercel project.
```

## PASTE END

---

## What you say to the other AI (short version)

Say this in your own words if you do not want to paste the whole box:

> This is an existing GitHub repo: https://github.com/harishamouti-cyber/welcly  
> Branch: `cursor/week-1-clerk-2ca1`  
> Read WELCLY-MASTER-BUILD.md, PROGRESS.md, and WELCLY-CRAWL-HANDOFF.md.  
> Do not train on 100 stores. Fix crawl + retrieval so each pasted store URL gets real answers from that store.  
> Deploy only to the existing Vercel project `welcly` → https://welcly.vercel.app (team harisalfarees-6035s-projects). Do not create a new Vercel app. Env is already set. After deploy, recreate clerks.

---

## Owner reminder after the other AI deploys

1. Open https://welcly.vercel.app  
2. Create a **new** clerk (old ones keep the old thin crawl)  
3. Paste your store URL  
4. Ask product + shipping questions before sharing the public link  
