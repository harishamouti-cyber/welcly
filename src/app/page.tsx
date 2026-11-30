import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { ProductHero } from "@/components/home/product-hero";
import { DevTabs } from "@/components/home/dev-tabs";
import { StudioShots } from "@/components/home/studio-shots";
import { Quotes } from "@/components/home/quotes";
import { FeatureVisual, type FeatureId } from "@/components/home/feature-visual";
import { AnswerPath } from "@/components/home/answer-path";
import { Statement } from "@/components/home/statement";
import { HomeMotion } from "@/components/home/home-motion";
import { Playground, EmbedTabs } from "@/components/home/playground";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FEATURES = [
  {
    id: "grounded",
    title: "Answers only from your pages",
    body: "Every reply is checked word-for-word against the text Welcly stored from your site, with an expandable Source quote. Zero hallucinations.",
    size: "wide",
  },
  {
    id: "product",
    title: "Exact product cards & real photos",
    body: "Ask about a product or recommendation and Mae shows the exact item with its real store photo, live stock badge, price, and in-page Add to cart.",
  },
  {
    id: "lead",
    title: "Closed-loop inbox & lead capture",
    body: "When a question needs a human, Mae collects email + full transcript. Reply directly from Studio and teach Mae the answer in one click.",
  },
  {
    id: "report",
    title: "Attributed revenue & Monday report",
    body: "Track real add-to-cart value, Shopify orders from chat, grounded resolution rate, and missed questions in Studio and your Monday digest.",
  },
  {
    id: "missed",
    title: "Missed questions, grouped",
    body: "Every unanswered question is grouped automatically. Write the official answer once and it becomes grounded knowledge immediately.",
  },
  {
    id: "booking",
    title: "Booking & returns flow",
    body: "Let visitors book open time slots or start structured return/exchange requests with order number and policy citation attached.",
  },
  {
    id: "resync",
    title: "Real-time Shopify & WooCommerce sync",
    body: "Update a price or sell out of a size? Press Resync, schedule daily syncs, or connect Shopify webhooks so stock stays accurate automatically.",
    size: "wide",
  },
] as const;

const TOPICS = [
  "Prices and plans",
  "Opening hours",
  "Delivery and shipping",
  "Returns and refunds",
  "Booking a visit",
  "Where to find you",
  "Parking and access",
  "What you offer",
  "Product details",
  "Policies",
  "Who to contact",
  "Gift cards",
  "Payment options",
  "Lead times",
  "Sizes and fit",
  "Accessibility",
];

const BEFORE_AFTER = [
  ["The same five questions arrive by email, DM and phone, every day.", "Visitors get those answers on your site, in your words, with the page they came from."],
  ["A question at 11 at night waits until morning, and the visitor moves on.", "It answers at any hour, and takes an email when a person should reply."],
  ["Bookings mean a back-and-forth to find a time.", "Visitors pick one of your open slots in the chat. Both of you get the email."],
  ["You never learn what people wanted but couldn’t find.", "Every unanswered question is grouped in Missed questions, so you can add the answer once."],
] as const;

const PLATFORMS = ["Shopify", "Squarespace", "Wix", "WordPress", "Webflow", "Framer", "Your own HTML"];

const FAQ = [
  ["Do I need to write answers myself?", "No. Paste your website. Welcly reads the public pages you already published and the chatbot answers from those words."],
  ["Will it invent prices or shipping rules?", "No. If a fact is not on your pages, it says it does not know and offers to take an email for you."],
  ["Which pages does it read?", "Only public pages on the host you paste, up to a page cap, with timeouts. Nothing behind a login, nothing on other sites."],
  ["What happens when my site changes?", "Press Resync and it reads your pages again. You can also set it to resync daily or weekly."],
  ["Can I run more than one chatbot?", `Yes. Pro includes ${PLAN_LIMITS.pro.chatbots} chatbots on one account, for example one per site, location or brand, sharing one monthly message allowance.`],
  ["Can I change its name and voice?", "Yes. It is called Mae unless you rename it. Each chatbot has its own welcome message, tone, brand colour, languages, allowed domains, and lead capture and booking switches."],
  ["Which kinds of businesses is it for?", "Any business with a public website: stores, services, practices, studios, venues, agencies. If the answer is written on your pages, the chatbot can give it."],
  ["Does it reply in other languages?", "Yes. By default it follows the visitor’s language. You can also set the languages each chatbot replies in."],
  ["Does it work on Shopify?", "Yes. Paste the script into your theme, or use the iframe. It works on any site where you can add a line of HTML."],
  ["Can I try before paying?", "Yes. Create a chatbot with no card. Claim it with your email when you want to keep it."],
] as const;

export default function Home() {
  const draft = PLAN_LIMITS.draft;
  const pro = PLAN_LIMITS.pro;
  const growth = PLAN_LIMITS.growth;
  const scale = PLAN_LIMITS.scale;
  return (
    <div className="h2">
      <div className="scroll-rail" aria-hidden="true">
        <span />
      </div>
      <SiteHeader />
      <main id="main">
        <ProductHero />

        <section className="band any" id="how" aria-labelledby="any-title">
          <div className="band-head">
            <h2 id="any-title">If your website answers it, so does your chatbot</h2>
            <p>
              Welcly is not built for one trade. A store, a practice, a studio, a venue, an agency, a school:
              anything you have written on your public pages becomes something visitors can simply ask.
            </p>
          </div>
          <div className="topics" aria-label="Questions visitors often ask" role="list">
            {[TOPICS.slice(0, 8), TOPICS.slice(8)].map((row, r) => (
              <div className="topics-row" key={r} data-row={r}>
                {row.map((t) => (
                  <span role="listitem" key={t}>
                    {t}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="band ba" aria-labelledby="ba-title">
          <div className="band-head">
            <h2 id="ba-title">What changes on a normal day</h2>
          </div>
          <div className="ba-grid">
            <p className="ba-k" aria-hidden="true">Before</p>
            <p className="ba-k is-with" aria-hidden="true">With Welcly</p>
            {BEFORE_AFTER.map(([before, after], idx) => (
              <div className="ba-row" key={before}>
                <p className="ba-before">
                  <span className="ba-idx" aria-hidden="true">{`0${idx + 1}`}</span>
                  <span className="sr-only">Before: </span>
                  {before}
                </p>
                <p className="ba-after">
                  <span className="sr-only">With Welcly: </span>
                  {after}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="band is-ink" aria-labelledby="path-title">
          <div className="band-head">
            <h2 id="path-title">How an answer is made</h2>
            <p>Four steps, every time. If step three finds nothing, it does not make something up.</p>
          </div>
          <AnswerPath />
        </section>

        <section className="band feat" aria-labelledby="features-title">
          <div className="band-head">
            <h2 id="features-title">Everything a business needs from a chatbot</h2>
          </div>
          <div className="features" data-hscroll>
            {FEATURES.map((f) => (
              <article key={f.title} className={`feature${"size" in f ? " is-wide" : ""}`}>
                <div className="feature-visual" aria-hidden="true">
                  <FeatureVisual id={f.id as FeatureId} />
                </div>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="band" aria-labelledby="settings-title">
          <div className="band-head">
            <h2 id="settings-title">One account, up to 25 chatbots, each with its own voice</h2>
            <p>
              One per store, location, or brand. Name, welcome message, tone, brand colour, light or
              dark widget theme, allowed domains, and languages are set per chatbot. Try it live.
            </p>
          </div>
          <Playground />
        </section>

        <section className="band" aria-labelledby="studio-title">
          <div className="band-head">
            <h2 id="studio-title">Your Studio, quiet by design</h2>
            <p>A checklist that gets you live, every page it reads with a way to leave one out, and your chatbot beside every screen so you can try it as you go. In light or dark.</p>
          </div>
          <StudioShots />
          <p className="band-note">Real Studio screens, from a draft chatbot.</p>
        </section>

        <section className="band split" aria-labelledby="lang-title">
          <div className="band-head">
            <h2 id="lang-title">It replies in your visitor’s language</h2>
            <p>
              Your pages can be in one language and your visitors in many. By default the chatbot follows the
              language the visitor writes in. Or choose the languages each chatbot uses.
            </p>
          </div>
          <div className="langs" aria-hidden="true">
            <p className="aw-msg is-visitor">Do you ship to Canada?</p>
            <p className="aw-msg is-mae">Yes, we ship to Canada for £12 in 7 to 10 working days.</p>
            <p className="aw-msg is-visitor">¿Hacen envíos a México?</p>
            <p className="aw-msg is-mae">La página de envíos no lo menciona. ¿Quiere dejar su correo?</p>
            <p className="aw-msg is-visitor">Êtes-vous ouverts le dimanche ?</p>
            <p className="aw-msg is-mae">Oui, de 8 h à 16 h le dimanche.</p>
            <span className="band-note">Example conversation.</span>
          </div>
        </section>

        <section className="band split is-ink" aria-labelledby="handoff-title">
          <div className="band-head">
            <h2 id="handoff-title">You step in when a person should</h2>
            <p>
              The chatbot handles the questions your pages answer. Everything else comes to you, with the
              conversation attached.
            </p>
          </div>
          <ul className="handoff">
            <li>
              <h3>An email for every lead</h3>
              <p>When it can’t answer, when someone books, or after hours, you get the contact and the question.</p>
            </li>
            <li>
              <h3>Conversations that need you are marked</h3>
              <p>Open one in the Studio and write your reply in the same thread.</p>
            </li>
            <li>
              <h3>Visitors rate answers</h3>
              <p>A helpful or not helpful on each reply shows you which pages need more detail.</p>
            </li>
          </ul>
        </section>

        <section className="band split" aria-labelledby="dev-title">
          <div className="band-head">
            <h2 id="dev-title">Fits the tools you already use</h2>
            <p>
              Invite your team by email. Export leads as CSV. Send events to your own systems with signed
              webhooks, or talk to your chatbot from your own code with the API.
            </p>
          </div>
          <DevTabs />
        </section>

        <section className="band" aria-labelledby="safe-title">
          <div className="band-head">
            <h2 id="safe-title">Careful by default</h2>
          </div>
          <ul className="safe">
            <li>
              <h3>Public pages only</h3>
              <p>Nothing behind a login, nothing on other sites. Only the host you paste.</p>
            </li>
            <li>
              <h3>A page cap and timeouts</h3>
              <p>Up to 300 pages per site, and you can skip paths you don’t want read.</p>
            </li>
            <li>
              <h3>Your domains only</h3>
              <p>The script and iframe load only on the domains you allow.</p>
            </li>
            <li>
              <h3>Your words only</h3>
              <p>Answers come from the stored text of your pages, with the source. Otherwise, “I don’t know.”</p>
            </li>
            <li>
              <h3>Delete any time</h3>
              <p>Delete one chatbot, or your whole account and everything in it, from the Studio.</p>
            </li>
          </ul>
        </section>

        <section className="band install" aria-labelledby="install-title">
          <div className="band-head">
            <h2 id="install-title">Put it on your site with one line</h2>
            <p>
              Paste the script before the closing body tag, or use the iframe. Both load only on the domains you
              allow. Works anywhere you can add HTML:
            </p>
            <ul className="platforms">
              {PLATFORMS.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <EmbedTabs />
        </section>

        <Statement />

        <Quotes />

        <section className="band" id="pricing" aria-labelledby="pricing-title">
          <div className="band-head">
            <h2 id="pricing-title">Start free, scale without per-resolution fees</h2>
            <p>Flat 1:1 message counts across every tier. No seat fees, no credit multipliers.</p>
          </div>
          <div className="plans plans-four">
            <article className="plan">
              <h3>Draft</h3>
              <p className="price" data-count="0">$0</p>
              <p className="plan-sub">Free while you try it</p>
              <ul>
                <li>{draft.chatbots} chatbot</li>
                <li>{draft.messages} messages a month</li>
                <li>Grounded answers, product cards &amp; Trust report</li>
                <li>Script, iframe &amp; public link</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Create a chatbot
              </Link>
            </article>
            <article className="plan is-pro">
              <h3>Pro</h3>
              <p className="price" data-count={pro.priceUsd}>${pro.priceUsd}</p>
              <p className="plan-sub">A month, coming soon</p>
              <ul>
                <li>{pro.chatbots} chatbots on one account</li>
                <li>{pro.messages.toLocaleString("en-US")} flat 1:1 messages, shared</li>
                <li>Never goes silent at limit (search-only mode)</li>
                <li>Hide “Welcomed by Welcly” included</li>
              </ul>
              <Link className="btn-h" href="/pricing">
                Compare plans
              </Link>
            </article>
            <article className="plan">
              <h3>Growth</h3>
              <p className="price" data-count={growth.priceUsd}>${growth.priceUsd}</p>
              <p className="plan-sub">A month, for busy stores</p>
              <ul>
                <li>{growth.chatbots} chatbots on one account</li>
                <li>{growth.messages.toLocaleString("en-US")} flat 1:1 messages, shared</li>
                <li>Attributed sales &amp; Shopify webhooks</li>
                <li>Hide badge + API &amp; signed webhooks</li>
              </ul>
              <Link className="btn-h secondary" href="/pricing">
                Compare plans
              </Link>
            </article>
            <article className="plan">
              <h3>Scale</h3>
              <p className="price" data-count={scale.priceUsd}>${scale.priceUsd}</p>
              <p className="plan-sub">A month, multi-store &amp; agencies</p>
              <ul>
                <li>{scale.chatbots} chatbots on one account</li>
                <li>{scale.messages.toLocaleString("en-US")} flat 1:1 messages, shared</li>
                <li>Full multi-store Studio &amp; team invites</li>
                <li>Hide badge + high-volume webhooks</li>
              </ul>
              <Link className="btn-h secondary" href="/pricing">
                Compare plans
              </Link>
            </article>
          </div>
          <p className="band-note">
            Paid plans ($24–$199/mo) are coming soon — start free with Draft and no card.{" "}
            <Link className="text-link" href="/vs/chatbase">
              See Welcly vs Chatbase
            </Link>
            .
          </p>
        </section>

        <section className="band faq" aria-labelledby="faq-title">
          <div className="band-head">
            <h2 id="faq-title">Questions owners ask us</h2>
          </div>
          <div className="faq-list">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="closing" aria-labelledby="closing-title">
          <div className="closing-gridlines" aria-hidden="true" />
          <div className="closing-copy">
            <p className="closing-kicker">Ready in under 60 seconds</p>
            <h2 id="closing-title">Your website already has the answers. Let it give them.</h2>
            <div className="closing-actions">
              <Link className="btn-h is-light" href="/#shop-url">
                Create your chatbot
              </Link>
              <Link className="btn-h is-outline-light" href="/grader">
                Grade your store free
              </Link>
            </div>
            <p className="closing-sub">Free Draft · No card required · Verified Trust report included</p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
      <HomeMotion />
    </div>
  );
}
