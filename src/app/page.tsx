import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
import { AwardHero } from "@/components/award/hero";
import { ProductStory } from "@/components/award/product-story";
import { Playground, EmbedTabs } from "@/components/award/playground";
import { AwardMotion } from "@/components/award/award-motion";
import { PLAN_LIMITS } from "@/lib/plans";
import "./award.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const SHOPS = [
  "Shopify stores",
  "Boutiques",
  "Hair salons",
  "Physio clinics",
  "Yoga studios",
  "Bakeries",
  "Dental practices",
  "Florists",
  "Bike shops",
  "Tattoo studios",
];

const FAQ = [
  {
    q: "Do I need to write answers myself?",
    a: "No. Paste your website. Welcly reads the public pages you already published and Mae answers from those words.",
  },
  {
    q: "Will it invent prices or shipping rules?",
    a: "No. If a fact is not on your site, the chatbot says it does not know and offers to take an email instead.",
  },
  {
    q: "What happens when my site changes?",
    a: "Press Resync and Welcly reads the pages again. Pro also resyncs every week on its own.",
  },
  {
    q: "Can I run more than one chatbot?",
    a: "Yes. Pro has three chatbots on one account — one per site, location or brand — sharing one monthly message allowance.",
  },
  {
    q: "Can I try before paying?",
    a: "Yes. Create a chatbot with no card. Claim it with your email when you want to keep it.",
  },
];

const draft = PLAN_LIMITS.draft;
const pro = PLAN_LIMITS.pro;

export default function Home() {
  return (
    <div className="aw">
      <SiteHeader tone="ink" />
      <main id="main">
        <AwardHero />

        <div className="aw-marquee" aria-label="Made for">
          <div className="aw-marquee-track">
            {[...SHOPS, ...SHOPS].map((s, i) => (
              <span key={i} aria-hidden={i >= SHOPS.length || undefined}>
                {s}
              </span>
            ))}
          </div>
        </div>

        <ProductStory />

        <section className="aw-section aw-features" aria-labelledby="features-title">
          <div className="aw-section-head">
            <p className="aw-kicker">
              <span>Everything in the box</span>
            </p>
            <h2 id="features-title" data-split>
              A chatbot that knows the shop, <em>and admits what it doesn’t.</em>
            </h2>
          </div>
          <div className="aw-bento">
            <article className="aw-tile is-wide is-ink" data-rise>
              <p className="aw-tile-k">Grounded answers</p>
              <h3>Only from your pages.</h3>
              <p>Every answer comes from stored page text, with the page it came from. If the words are not there, it says “I don’t know.”</p>
              <div className="aw-tile-demo aw-grounded" aria-hidden="true">
                <p className="aw-msg is-visitor">Are you open on Sunday?</p>
                <p className="aw-msg is-mae">
                  Yes, 11 to 4 on Sundays.
                  <span className="aw-source">Source · /hours</span>
                </p>
                <p className="aw-msg is-visitor">Do you price match?</p>
                <p className="aw-msg is-mae">I don’t know — your site doesn’t say. Want the shop to email you?</p>
              </div>
            </article>
            <article className="aw-tile" data-rise>
              <p className="aw-tile-k">Lead capture</p>
              <h3>A name when it should ask.</h3>
              <p>When it doesn’t know, when someone books, or after hours, it asks for an email or phone. You get it right away.</p>
              <div className="aw-tile-demo" aria-hidden="true">
                <div className="aw-field">
                  <span>Email</span>
                  <strong>sam@example.com</strong>
                </div>
              </div>
            </article>
            <article className="aw-tile" data-rise>
              <p className="aw-tile-k">Booking</p>
              <h3>Visits in your open slots.</h3>
              <p>Set the times you’re free. Visitors pick one in the chat. Both sides get the email.</p>
              <div className="aw-tile-demo aw-slots" aria-hidden="true">
                <span>Thu 10:00</span>
                <span className="is-on">Thu 3:30</span>
                <span>Fri 11:00</span>
                <span>Sat 9:30</span>
              </div>
            </article>
            <article className="aw-tile" data-rise>
              <p className="aw-tile-k">Product cards</p>
              <h3>Products, with prices.</h3>
              <p>When a visitor asks about something you sell, it shows the product card from your own pages.</p>
              <div className="aw-tile-demo" aria-hidden="true">
                <div className="aw-product">
                  <span className="aw-product-img" />
                  <div>
                    <strong>Linen apron</strong>
                    <span>$42 · View product</span>
                  </div>
                </div>
              </div>
            </article>
            <article className="aw-tile" data-rise>
              <p className="aw-tile-k">Missed questions</p>
              <h3>What it couldn’t answer.</h3>
              <p>Similar misses are grouped. Write the answer once and it joins what the chatbot knows.</p>
              <ul className="aw-tile-demo aw-missed" aria-hidden="true">
                <li><span>Gift wrap?</span><b>×4</b></li>
                <li><span>Parking nearby?</span><b>×2</b></li>
              </ul>
            </article>
            <article className="aw-tile" data-rise>
              <p className="aw-tile-k">Monday report</p>
              <h3>One email a week.</h3>
              <p>Every Monday: conversations, leads, bookings and the top questions it missed.</p>
              <div className="aw-tile-demo aw-report" aria-hidden="true">
                <div><strong>148</strong><span>chats</span></div>
                <div><strong>12</strong><span>leads</span></div>
                <div><strong>5</strong><span>bookings</span></div>
              </div>
            </article>
            <article className="aw-tile" data-rise>
              <p className="aw-tile-k">Resync</p>
              <h3>Changed a price? Resync.</h3>
              <p>One button reads your pages again. Pro also resyncs weekly, so answers stay current.</p>
              <div className="aw-tile-demo aw-resync" aria-hidden="true">
                <span className="aw-tick" /> 14 pages read · 2 changed
              </div>
            </article>
          </div>
        </section>

        <section className="aw-section aw-settings" aria-labelledby="settings-title">
          <div className="aw-section-head">
            <p className="aw-kicker">
              <span>Many chatbots, one account</span>
            </p>
            <h2 id="settings-title" data-split>
              Each chatbot, <em>its own voice.</em>
            </h2>
            <p className="aw-lede">
              One per site, location or brand. Name (Mae by default), welcome message, tone, brand colour, allowed domains, lead capture, booking and languages are set per chatbot. Try it.
            </p>
          </div>
          <Playground />
        </section>

        <section className="aw-section aw-install" aria-labelledby="install-title">
          <div className="aw-install-copy">
            <p className="aw-kicker">
              <span>Install</span>
            </p>
            <h2 id="install-title" data-split>
              One line, <em>or an iframe.</em>
            </h2>
            <p className="aw-lede">
              Paste the script before <code>&lt;/body&gt;</code> on Shopify, Squarespace, Wix, WordPress or your own code. Prefer a frame? Use the iframe. Both only load on the domains you allow.
            </p>
          </div>
          <EmbedTabs />
        </section>

        <section className="aw-section aw-pricing" id="pricing" aria-labelledby="pricing-title">
          <div className="aw-section-head">
            <p className="aw-kicker">
              <span>Pricing</span>
            </p>
            <h2 id="pricing-title" data-split>
              Start free. <em>Pay when it works.</em>
            </h2>
          </div>
          <div className="aw-plans">
            <article className="aw-plan">
              <header>
                <h3>Draft</h3>
                <p className="aw-price">
                  $0<span>while you try</span>
                </p>
              </header>
              <ul>
                <li><strong>{draft.chatbots} chatbot</strong></li>
                <li><strong>{draft.messages} messages</strong> a month</li>
                <li>Answers from your public pages</li>
                <li>Leads, booking and missed questions</li>
                <li>Script, iframe and public link</li>
              </ul>
              <Link className="aw-btn is-line" href="/#shop-url">
                Create a chatbot <Arrow />
              </Link>
            </article>
            <article className="aw-plan is-pro">
              <header>
                <h3>Pro</h3>
                <p className="aw-price">
                  $24<span>a month, planned</span>
                </p>
              </header>
              <ul>
                <li><strong>{pro.chatbots} chatbots</strong> on one account</li>
                <li><strong>{pro.messages.toLocaleString("en-US")} messages</strong> a month, shared</li>
                <li>Weekly resync, plus Resync on demand</li>
                <li>Monday report and booking emails</li>
                <li>Hide “Powered by Welcly”</li>
              </ul>
              <Link className="aw-btn" href="/pricing" data-magnetic>
                See Pro <Arrow />
              </Link>
            </article>
          </div>
          <p className="aw-honest">
            Welcly is in early access. Drafts need no card. Paid plans open next.
          </p>
        </section>

        <section className="aw-section aw-faq" aria-labelledby="faq-title">
          <h2 id="faq-title" data-split>
            Questions, <em>answered.</em>
          </h2>
          <div>
            {FAQ.map((item, i) => (
              <details key={item.q} data-rise>
                <summary>
                  <span>0{i + 1}</span>
                  {item.q}
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="aw-cta" aria-labelledby="cta-title">
          <h2 id="cta-title" data-split>
            Paste your website. <em>Meet Mae.</em>
          </h2>
          <Link className="aw-btn is-paper" href="/#shop-url" data-magnetic>
            Create your chatbot <Arrow />
          </Link>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
      <AwardMotion />
    </div>
  );
}
