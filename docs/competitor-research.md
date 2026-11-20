# Chatbase and competitors: how they work, and where Welcly wins

Researched 2026-11-20 from each product's public docs and pricing pages (sources at the end).
Prices are list prices on that date. Where a page did not say something, this says "not stated".

## How Chatbase works

**Setup.** Sign up (7-day trial) → New AI Agent → "How would you like to train your AI Agent?":
paste a website (crawls the whole domain), or add files (.pdf, .txt, .doc, .docx, max 20 MB each),
text, Q&A (bulk upload max 100 rows), Notion, tickets. Optional templates (support, sales,
shopping). Sources sync in a few minutes. Test in the Playground; deploy from Channels → Chat
Bubble → copy script → Publish.

**Settings.** Model dropdown (default "Auto", 1 credit; OpenAI, Anthropic, Google, DeepSeek, xAI,
Mistral and others). Temperature 0 to 1 (default 0). Instructions up to 30,000 characters, with a
separate Guardrails field. Drafts: instructions, model and Actions need Publish; data goes live on
sync. Weekly auto-resync (not configurable) on paid plans. No persona or name field: you write it
into the instructions.

**Widget.** Floating bubble or iframe; custom icon and colours, welcome messages, starter
questions, auto-open, feedback buttons, domain allowlist. Guides for WordPress, Webflow, Wix,
Framer, Shopify.

**Actions.** Escalation to a helpdesk or live chat, Shopify (products, cart, orders, returns),
Stripe, lead forms, Cal.com / Calendly, web search, custom API calls with inline "widgets". 8
Actions per agent on Basic. A reply that triggers an Action costs double credits.

**Channels and integrations.** WhatsApp, Messenger, Instagram, Slack, email, phone; Zendesk,
Salesforce, Intercom, HubSpot, Freshdesk, Gorgias and more; Zapier, webhooks, API, MCP.

**Improving answers.** Conversation logs, topics and sentiment (advanced analytics on Business
only), "Revise answer" saves a corrected Q&A, automated test conversations, side-by-side model
compare. No confidence score was found.

**Pricing.** Basic $150/mo ($120 billed yearly): 4,000 credits, **1 agent**, 40 MB data.
Business $500/mo ($400 yearly): 15,000 credits, 1 agent. Extra agent $25/mo. **Removing "Powered
by Chatbase" is $99/mo.** Credits per reply vary by model (1 to 5). Reviews cite billing and
support complaints and the cost of unlocking features.

## The rest of the market

| Product | Cheapest paid | Free plan | Bots on cheapest paid | At the limit | Remove badge |
|---|---|---|---|---|---|
| Chatbase | $150/mo | Trial only | 1 | Buy credits ($40 per 1,000) | $99/mo add-on |
| CustomGPT | $99/mo | Trial, card needed | 10 | Agents stop responding | $499 plan |
| SiteGPT | $59/mo | Trial, card needed | 1 | Buy message packs | $39/mo add-on |
| Botpress | $150/mo (yearly) | 100 conversations | Unlimited | Auto-buys packs | Plus plan |
| Tidio | $33/mo (yearly) | 50 conversations | not stated | Auto-upgrades tier | $20/mo add-on |
| Intercom Fin | $0.99 per outcome + seats | Trial | n/a | Billed per outcome, handoffs count | not stated |
| DocsBot | $49/mo | 1 bot, 50 pages | 1 | Bot stops, shows an error | $499 plan |
| Chatling | $25/mo | 1 agent, 200 credits | 2 | Buy credits | $35/mo add-on |
| Wonderchat | $39/mo | 50 replies | 1 | AI stops replying | Enterprise only |

Other facts that matter: the cheapest plan with 3+ bots is Chatling Growth at $75/mo. A weekly
"unanswered questions" digest starts at SiteGPT Growth ($129, $79 yearly). Auto-sync is $499 on
CustomGPT. Only CustomGPT puts citations and anti-hallucination on its pricing page, from $99.
Several products charge 10x to 40x more per message for better models.

## Where Welcly beats them

| Welcly | Them |
|---|---|
| **Pro $24: 3 chatbots, 1,000 messages** | Cheapest 3-bot plan is $75 (Chatling); Chatbase is $150 for one |
| **Never goes silent at the limit**: asks for an email, tells the owner (shipped 2026-11-20) | DocsBot, CustomGPT, Wonderchat stop replying |
| **Every answer cites the page; "I don't know" otherwise**, on every plan | Citations on a pricing page only at CustomGPT, from $99 |
| **Monday report with missed questions**, included | $79 to $149 elsewhere |
| **Badge removable on Pro** | $20 to $99/mo add-on, or $499 plans |
| **Product cards from the shop's own pages**, plus exact answers to "cheapest", "under $40", "how many" (shipped 2026-11-20) | No pricing page lists product cards |
| **Booking and lead capture in the base plan** | DocsBot from $49; Tidio needs a $24 add-on |
| **One flat message**, whatever the model | 1x to 40x credits per message by model |
| **$0 draft, no card**, built in under a minute from a real site | Small free tiers or card-required trials |

## What to build next to keep the lead

1. **Shopify order status and stock** (Chatbase, Tidio and Wonderchat have it). Read-only via the
   Storefront API, opt-in per shop.
2. **"Revise answer" in one click** from a conversation, saved as the shop's own answer (Chatbase
   has it; Welcly has missed questions but not inline revise).
3. **Answer tests**: let the owner save 10 questions and re-run them after each resync, with a
   pass/fail list. Chatbase has simulated tests; nobody at $24 does.
4. **WhatsApp and Instagram** replies from the same knowledge (Chatbase, Wonderchat).
5. **Files and Q&A upload** (PDF price lists, menus) next to the website crawl.
6. **Daily change check** of the sitemap, so a price change is picked up the same day.

## Sources

- https://www.chatbase.co/pricing, https://www.chatbase.co/docs and its quick-start, data
  sources, build, models, actions and integrations pages
- https://customgpt.ai/pricing/, https://sitegpt.ai/pricing, https://botpress.com/pricing,
  https://www.tidio.com/pricing/, https://www.intercom.com/pricing, https://docsbot.ai/pricing,
  https://www.chatling.ai/pricing, https://www.wonderchat.io/pricing
- Reviews: https://lindy.ai/blog/chatbase-review, https://www.capterra.com/p/10012414/Chatbase/reviews/,
  https://www.g2.com/products/chatbase-chatbase
