import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { CounterStory } from "@/components/scene/counter-story";
import { ShopTypes } from "@/components/home2/shop-types";
import { AnswerPath } from "@/components/home2/answer-path";
import { Statement } from "@/components/home2/statement";
import { HomeMotion } from "@/components/home2/home-motion";
import { Playground, EmbedTabs } from "@/components/award/playground";
import { PLAN_LIMITS } from "@/lib/plans";
import "./home.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FEATURES = [
  {
    title: "Answers only from your pages",
    body: "Every reply is built from the text Welcly stored from your site, with the page it came from. Nothing from the open web.",
    size: "wide",
  },
  {
    title: "Lead capture",
    body: "When it can’t answer, when someone books, or after hours, it asks for an email or phone and sends it to you.",
  },
  {
    title: "Booking",
    body: "Set your open slots. Visitors pick one in the chat, and both of you get the confirmation email.",
  },
  {
    title: "Product cards",
    body: "Ask about something you sell and the reply shows the product with its price and a link, read from your pages.",
  },
  {
    title: "Missed questions",
    body: "Everything it couldn’t answer, grouped by meaning. Add an answer once and it becomes part of what it knows.",
  },
  {
    title: "The Monday report",
    body: "One email each Monday: conversations, leads, bookings, and the questions it missed last week.",
  },
  {
    title: "Resync",
    body: "Changed a price or your hours? Press Resync and it reads your pages again. Pro also resyncs every week.",
    size: "wide",
  },
] as const;

const PLATFORMS = ["Shopify", "Squarespace", "Wix", "WordPress", "Webflow", "Framer", "Your own HTML"];

const FAQ = [
  ["Do I need to write answers myself?", "No. Paste your website. Welcly reads the public pages you already published and the chatbot answers from those words."],
  ["Will it invent prices or shipping rules?", "No. If a fact is not on your pages, it says it does not know and offers to take an email for you."],
  ["Which pages does it read?", "Only public pages on the host you paste, up to a page cap, with timeouts. Nothing behind a login, nothing on other sites."],
  ["What happens when my site changes?", "Press Resync and it reads your pages again. On Pro it also resyncs every week."],
  ["Can I run more than one chatbot?", `Yes. Pro includes ${PLAN_LIMITS.pro.chatbots} chatbots on one account, for example one per site, location or brand, sharing one monthly message allowance.`],
  ["Can I change its name and voice?", "Yes. It is called Mae unless you rename it. Each chatbot has its own welcome message, tone, brand colour, languages, allowed domains, and lead capture and booking switches."],
  ["Does it work on Shopify?", "Yes. Paste the script into your theme, or use the iframe. It works on any site where you can add a line of HTML."],
  ["Can I try before paying?", "Yes. Create a chatbot with no card. Claim it with your email when you want to keep it."],
] as const;

export default function Home() {
  const draft = PLAN_LIMITS.draft;
  const pro = PLAN_LIMITS.pro;
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <CounterStory />

        <section className="band" id="how" aria-labelledby="qa-title">
          <div className="band-head">
            <h2 id="qa-title">The questions your counter gets, answered online</h2>
            <p>
              Pick a kind of business. These are the questions visitors type, and what the chatbot does with
              each one.
            </p>
          </div>
          <ShopTypes />
        </section>

        <section className="band is-ink" aria-labelledby="path-title">
          <div className="band-head">
            <h2 id="path-title">How an answer is made</h2>
            <p>Four steps, every time. If step three finds nothing, it does not make something up.</p>
          </div>
          <AnswerPath />
        </section>

        <section className="band" aria-labelledby="features-title">
          <div className="band-head">
            <h2 id="features-title">Everything a shop needs from a chatbot</h2>
          </div>
          <div className="features">
            {FEATURES.map((f) => (
              <article key={f.title} className={`feature${"size" in f ? " is-wide" : ""}`}>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="band" aria-labelledby="settings-title">
          <div className="band-head">
            <h2 id="settings-title">One account, up to three chatbots, each with its own voice</h2>
            <p>
              One per site, location or brand. Name, welcome message, tone, brand colour, allowed domains,
              lead capture, booking and languages are set per chatbot. Try it here.
            </p>
          </div>
          <Playground />
        </section>

        <section className="band is-enamel" aria-labelledby="studio-title">
          <div className="band-head">
            <h2 id="studio-title">Your Studio, quiet by design</h2>
            <p>Conversations, leads, bookings and missed questions in one calm list. No dashboard to learn.</p>
          </div>
          <div className="studio" aria-hidden="true">
            <div className="studio-side">
              <strong>Maple &amp; Moss</strong>
              <span className="is-on">Conversations</span>
              <span>Leads</span>
              <span>Bookings</span>
              <span>Missed questions</span>
              <span>Knowledge</span>
              <span>Settings</span>
              <span>Put it on your site</span>
            </div>
            <div className="studio-main">
              <div className="studio-row">
                <b>Do you ship to Canada?</b>
                <span>Answered from /shipping</span>
              </div>
              <div className="studio-row">
                <b>Can I book a fitting Thursday?</b>
                <span>Booked Thu 3:30 pm</span>
              </div>
              <div className="studio-row is-miss">
                <b>Do you gift wrap?</b>
                <span>Missed, asked 4 times. Add an answer</span>
              </div>
              <div className="studio-row">
                <b>Is the mug dishwasher safe?</b>
                <span>Answered from /products/mug</span>
              </div>
              <div className="studio-row">
                <b>Have it in blue?</b>
                <span>Lead: sam@example.com</span>
              </div>
            </div>
          </div>
          <p className="band-note">Sample data from the fictional Maple &amp; Moss shop.</p>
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

        <section className="band" id="pricing" aria-labelledby="pricing-title">
          <div className="band-head">
            <h2 id="pricing-title">Start free, upgrade when it earns its place</h2>
          </div>
          <div className="plans">
            <article className="plan">
              <h3>Draft</h3>
              <p className="price">$0</p>
              <p className="plan-sub">While you try it</p>
              <ul>
                <li>{draft.chatbots} chatbot</li>
                <li>{draft.messages} messages a month</li>
                <li>Answers from your public pages</li>
                <li>Leads, booking and missed questions</li>
                <li>Script, iframe and public link</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Create a chatbot
              </Link>
            </article>
            <article className="plan is-pro">
              <h3>Pro</h3>
              <p className="price">$24</p>
              <p className="plan-sub">A month, planned price</p>
              <ul>
                <li>{pro.chatbots} chatbots on one account</li>
                <li>{pro.messages.toLocaleString("en-US")} messages a month, shared</li>
                <li>Weekly resync, plus Resync any time</li>
                <li>The Monday report and booking emails</li>
                <li>Hide “Powered by Welcly”</li>
              </ul>
              <Link className="btn-h" href="/pricing">
                Compare plans
              </Link>
            </article>
          </div>
          <p className="band-note">Welcly is in early access. Drafts need no card. Paid plans open next.</p>
        </section>

        <section className="band faq" aria-labelledby="faq-title">
          <div className="band-head">
            <h2 id="faq-title">Questions shop owners ask us</h2>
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
          <h2 id="closing-title">Your website already has the answers. Give them a counter.</h2>
          <Link className="btn-h is-brass" href="/#shop-url">
            Create your chatbot
          </Link>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
      <HomeMotion />
    </div>
  );
}
