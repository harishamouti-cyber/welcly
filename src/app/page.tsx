import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { FoldHero } from "@/components/home/fold-hero";
import "./fold.css";
import { StudioShots } from "@/components/home/studio-shots";
import { Quotes } from "@/components/home/quotes";
import { FeatureVisual } from "@/components/home/feature-visual";
import { Statement } from "@/components/home/statement";
import { HomeMotion } from "@/components/home/home-motion";
import { Playground, EmbedTabs } from "@/components/home/playground";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const INDEX_ITEMS = [
  [
    "Real-time store sync",
    "Update a price or sell out of a size? Press Resync, schedule daily syncs, or connect Shopify so stock stays accurate on its own.",
  ],
  [
    "Bookings & return requests",
    "Let shoppers pick open booking times or start a structured return or exchange right inside the chat, with your policy attached.",
  ],
  [
    "Missed questions, grouped once",
    "Whenever a page doesn’t say, Mae says she doesn’t know and groups similar misses in Studio so you write the answer once.",
  ],
  [
    "Attributed sales & Monday report",
    "See cart value added from chat, completed orders, and a calm Monday morning summary of what shoppers asked all week.",
  ],
  [
    "Public pages only, your domains only",
    "Nothing behind a login, nothing pulled from the open web, and the widget loads only on the domains you approve.",
  ],
  [
    "Delete any time",
    "Remove a single chatbot or your whole account whenever you choose, straight from your Studio.",
  ],
] as const;

const BEFORE_AFTER = [
  [
    "The same five questions arrive by email, DM and phone, every day.",
    "Visitors get those answers on your site, in your words, with the page they came from.",
  ],
  [
    "A question at 11 at night waits until morning, and the visitor moves on.",
    "It answers at any hour, and takes an email when a person should reply.",
  ],
  [
    "Bookings mean a back-and-forth to find a time.",
    "Visitors pick one of your open slots in the chat. Both of you get the email.",
  ],
  [
    "You never learn what people wanted but couldn’t find.",
    "Every unanswered question is grouped in Missed questions, so you can add the answer once.",
  ],
] as const;

const PLATFORMS = ["Shopify", "Squarespace", "Wix", "WordPress", "Webflow", "Framer", "Any HTML"];

const FAQ = [
  [
    "Do I need to write answers myself?",
    "No. Paste your website. Welcly reads the public pages you already published and the chatbot answers from those words.",
  ],
  [
    "Will it invent prices or shipping rules?",
    "No. If a fact is not on your pages, it says it does not know and offers to take an email for you.",
  ],
  [
    "Which pages does it read?",
    "Only public pages on the host you paste, up to a page cap, with timeouts. Nothing behind a login, nothing on other sites.",
  ],
  [
    "What happens when my site changes?",
    "Press Resync and it reads your pages again. You can also set it to resync daily or weekly.",
  ],
  [
    "Can I run more than one chatbot?",
    `Yes. Pro includes ${PLAN_LIMITS.pro.chatbots} chatbots on one account, for example one per site, location or brand, sharing one monthly message allowance.`,
  ],
  [
    "Can I change its name and voice?",
    "Yes. It is called Mae unless you rename it. Each chatbot has its own welcome message, tone, brand colour, languages, allowed domains, and lead capture and booking switches.",
  ],
  [
    "Which kinds of businesses is it for?",
    "Any business with a public website: stores, services, practices, studios, venues, agencies. If the answer is written on your pages, the chatbot can give it.",
  ],
  [
    "Does it reply in other languages?",
    "Yes. By default it follows the visitor’s language. You can also set the languages each chatbot replies in.",
  ],
  [
    "Does it work on Shopify?",
    "Yes. Paste the script into your theme, or use the iframe. It works on any site where you can add a line of HTML.",
  ],
  [
    "Can I try before paying?",
    "Yes. Create a chatbot with no card. Claim it with your email when you want to keep it.",
  ],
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
      <SiteHeader tone="hero" />
      <main id="main">
        <FoldHero />

        <section className="band ed-showcase" id="how" aria-labelledby="showcase-title">
          <div className="band-head">
            <h2 id="showcase-title">
              Built for real shops, <em>not generic scripts.</em>
            </h2>
            <p>
              Everything your store has already written — prices, sizing, shipping, returns,
              products — becomes something visitors can simply ask.
            </p>
          </div>

          <div className="ed-gallery">
            <article className="ed-story-item is-wide">
              <div className="ed-canvas-frame is-dark-canvas" aria-hidden="true">
                <Image
                  src="/art/chapter-craft.jpg"
                  alt=""
                  fill
                  sizes="(max-width: 900px) 100vw, 720px"
                  className="ed-canvas-bg"
                />
                <div className="ed-canvas-inner">
                  <FeatureVisual id="grounded" />
                </div>
              </div>
              <div className="ed-story-copy">
                <h3>Answers only from your own pages</h3>
                <p>
                  Every reply is checked word-for-word against your site and cites the exact page it
                  came from. When a page is silent, Mae says so honestly.
                </p>
              </div>
            </article>

            <article className="ed-story-item">
              <div className="ed-art-frame">
                <Image
                  src="/art/studio-vessel.jpg"
                  alt="Curated stoneware mug and brushed brass studio objects on warm travertine stone"
                  width={1200}
                  height={900}
                  sizes="(max-width: 900px) 100vw, 520px"
                  className="ed-art-img"
                />
              </div>
              <div className="ed-story-copy">
                <h3>Exact products and real store photos</h3>
                <p>
                  Ask about an item or recommendation and Mae shows your real product photograph,
                  live price, stock status, and in-page Add to cart.
                </p>
              </div>
            </article>

            <article className="ed-story-item">
              <div className="ed-canvas-frame is-stone-canvas" aria-hidden="true">
                <div className="ed-canvas-inner">
                  <FeatureVisual id="lead" />
                </div>
              </div>
              <div className="ed-story-copy">
                <h3>A quiet handoff when a person should reply</h3>
                <p>
                  When a shopper needs you, Mae collects their email and conversation thread. Reply
                  straight from Studio and teach Mae the answer in one click.
                </p>
              </div>
            </article>

            <article className="ed-story-item is-wide">
              <div className="ed-canvas-frame is-cobalt-canvas" aria-hidden="true">
                <div className="ed-canvas-inner ed-langs-inner">
                  <p className="aw-msg is-visitor">Do you ship to Canada?</p>
                  <p className="aw-msg is-mae">
                    Yes, we ship to Canada for £12 in 7 to 10 working days.
                  </p>
                  <p className="aw-msg is-visitor">¿Hacen envíos a México?</p>
                  <p className="aw-msg is-mae">
                    La página de envíos no lo menciona. ¿Quiere dejar su correo?
                  </p>
                  <p className="aw-msg is-visitor">Êtes-vous ouverts le dimanche ?</p>
                  <p className="aw-msg is-mae">Oui, de 8 h à 16 h le dimanche.</p>
                </div>
              </div>
              <div className="ed-story-copy">
                <h3>Replies in your visitor’s language</h3>
                <p>
                  Your pages can be written in one language and your shoppers in many. Mae replies
                  naturally in whichever language the customer writes in.
                </p>
              </div>
            </article>
          </div>
        </section>

        <section className="band ed-index is-stone" aria-labelledby="index-title">
          <div className="ed-index-grid">
            <div className="ed-index-lead">
              <h2 id="index-title">
                Everything else, <em>quietly handled.</em>
              </h2>
              <p>
                Put it live on your store with one line of code. Works anywhere you can add HTML.
              </p>
              <ul className="platforms">
                {PLATFORMS.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <div className="ed-index-embed">
                <EmbedTabs />
              </div>
            </div>
            <dl className="ed-index-list">
              {INDEX_ITEMS.map(([title, body]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="band ed-playground" aria-labelledby="settings-title">
          <div className="band-head">
            <h2 id="settings-title">
              Every storefront in its own <em>voice.</em>
            </h2>
            <p>
              Run one chatbot or up to 25 across your brands and locations. Set the name, welcome
              note, tone, brand colour, theme, and placement per store. Try it live.
            </p>
          </div>
          <Playground />
        </section>

        <section className="band is-ink ed-studio" aria-labelledby="studio-title">
          <div className="band-head">
            <h2 id="studio-title">
              Your Studio, <em>quiet by design.</em>
            </h2>
            <p>
              A calm setup checklist, every page your chatbot reads with a button to leave any page
              out, and your live assistant right beside every screen.
            </p>
          </div>
          <StudioShots />
          <p className="band-note">Real Studio screens, captured from a draft chatbot.</p>
        </section>

        <section className="band ba is-stone" aria-labelledby="ba-title">
          <div className="band-head">
            <h2 id="ba-title">What changes on a normal day</h2>
          </div>
          <div className="ba-grid">
            <p className="ba-k" aria-hidden="true">
              Before
            </p>
            <p className="ba-k is-with" aria-hidden="true">
              With Welcly
            </p>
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

        <Statement />

        <Quotes />

        <section className="band ed-pricing" id="pricing" aria-labelledby="pricing-title">
          <div className="band-head">
            <h2 id="pricing-title">
              Start free, grow <em>without surprises.</em>
            </h2>
            <p>Flat 1:1 message counts across every tier. No seat fees, no credit multipliers.</p>
          </div>
          <div className="plans plans-four">
            <article className="plan">
              <h3>Draft</h3>
              <p className="price">$0</p>
              <p className="plan-sub">Free while you try it</p>
              <ul>
                <li>{draft.chatbots} chatbot</li>
                <li>{draft.messages} messages a month</li>
                <li>Source-verified answers and real product cards</li>
                <li>Script, iframe and public link</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Create a chatbot
              </Link>
            </article>
            <article className="plan is-pro">
              <h3>Pro</h3>
              <p className="price">${pro.priceUsd}</p>
              <p className="plan-sub">A month, coming soon</p>
              <ul>
                <li>{pro.chatbots} chatbots on one account</li>
                <li>{pro.messages.toLocaleString("en-US")} flat 1:1 messages, shared</li>
                <li>Never goes silent at limit</li>
                <li>Hide “Welcomed by Welcly” included</li>
              </ul>
              <Link className="btn-h" href="/pricing">
                Compare plans
              </Link>
            </article>
            <article className="plan">
              <h3>Growth</h3>
              <p className="price">${growth.priceUsd}</p>
              <p className="plan-sub">A month, for busy stores</p>
              <ul>
                <li>{growth.chatbots} chatbots on one account</li>
                <li>{growth.messages.toLocaleString("en-US")} flat 1:1 messages, shared</li>
                <li>Attributed sales and Shopify sync</li>
                <li>Hide badge plus API and webhooks</li>
              </ul>
              <Link className="btn-h secondary" href="/pricing">
                Compare plans
              </Link>
            </article>
            <article className="plan">
              <h3>Scale</h3>
              <p className="price">${scale.priceUsd}</p>
              <p className="plan-sub">A month, multi-store and agencies</p>
              <ul>
                <li>{scale.chatbots} chatbots on one account</li>
                <li>{scale.messages.toLocaleString("en-US")} flat 1:1 messages, shared</li>
                <li>Full multi-store Studio and team invites</li>
                <li>Hide badge plus high-volume sync</li>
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

        <section className="band faq is-stone" aria-labelledby="faq-title">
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

        <section className="closing is-art-closing" aria-labelledby="closing-title">
          <div className="closing-art" aria-hidden="true">
            <Image
              src="/art/chapter-craft.jpg"
              alt=""
              fill
              sizes="100vw"
              className="closing-art-img"
            />
          </div>
          <div className="closing-copy">
            <h2 id="closing-title">
              Your website already has the answers. <em>Let it give them.</em>
            </h2>
            <div className="closing-actions">
              <Link className="btn-h is-light" href="/#shop-url">
                Create your chatbot
              </Link>
              <Link className="btn-h is-outline-light" href="/grader">
                Grade your store free
              </Link>
            </div>
            <p className="closing-sub">
              Free Draft with no card. See it answer from your own pages in a minute.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
      <HomeMotion />
    </div>
  );
}
