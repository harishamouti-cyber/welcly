import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateMae } from "@/components/create-mae";
import { CounterDemo } from "@/components/book/counter-demo";
import { PhoneChat } from "@/components/apple/phone-chat";
import { AppleMotion } from "@/components/apple/apple-motion";
import { HeroLive } from "@/components/apple/hero-live";
import {
  LiveCite,
  LiveCrawl,
  LiveInbox,
  LiveLangs,
  LiveSetup,
} from "@/components/apple/live-tiles";
import { Quotes } from "@/components/home/quotes";
import { PLAN_LIMITS } from "@/lib/plans";
import "./apple.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const MANIFESTO =
  "Welcly reads the pages you already published. It answers your visitors in your own words, at any hour. It shows the page every answer came from. And when the page is silent, it says so.";

const STORY = [
  ["11:04 pm. A visitor asks.", "Your shop is closed. Your website isn’t."],
  ["It reads your pages.", "Only the public pages on your own site."],
  [
    "It answers, with the page.",
    "Your words, and a link to where they came from.",
  ],
  [
    "Not on your pages? It says so.",
    "No guessing. It takes an email so you can reply.",
  ],
] as const;

const FAQ = [
  [
    "Do I need to write answers myself?",
    "No. Paste your website. Welcly reads the public pages you already published and answers from those words.",
  ],
  [
    "Will it invent prices or shipping rules?",
    "No. If a fact is not on your pages, it says it does not know and offers to take an email for you.",
  ],
  [
    "Which pages does it read?",
    "Only public pages on the site you paste, up to a page limit. Nothing behind a login, nothing from other sites.",
  ],
  [
    "Which website builders does it work with?",
    "Shopify, Squarespace, Wix, WordPress, Webflow, Framer, or any site where you can paste one line.",
  ],
  [
    "Can I try before paying?",
    "Yes. Create a chatbot with no card, and claim it with your email when you want to keep it.",
  ],
] as const;

export default function Home() {
  const { draft, pro, growth, scale } = PLAN_LIMITS;
  const plans = [
    [
      "Draft",
      "Free",
      "while you try it",
      [
        `${draft.chatbots} chatbot`,
        `${draft.messages} messages a month`,
        "Answers with sources",
      ],
    ],
    [
      "Pro",
      `$${pro.priceUsd}`,
      "per month",
      [
        `${pro.chatbots} chatbots`,
        `${pro.messages.toLocaleString("en-US")} messages a month`,
        "Remove the Welcly badge",
      ],
    ],
    [
      "Growth",
      `$${growth.priceUsd}`,
      "per month",
      [
        `${growth.chatbots} chatbots`,
        `${growth.messages.toLocaleString("en-US")} messages a month`,
        "Shopify sync and sales",
      ],
    ],
    [
      "Scale",
      `$${scale.priceUsd}`,
      "per month",
      [
        `${scale.chatbots} chatbots`,
        `${scale.messages.toLocaleString("en-US")} messages a month`,
        "Team invites",
      ],
    ],
  ] as const;

  return (
    <div className="ap">
      <SiteHeader />
      <main id="main">
        {/* Hero */}
        <section className="hx" aria-labelledby="hx-h1">
          <div className="hx-in">
            <div className="hx-copy">
              <p className="hx-badge">
                For Shopify, Wix, Squarespace, WordPress and any website
              </p>
              <h1 id="hx-h1">
                Your website, <span className="hx-mark">answering</span> every
                customer.
              </h1>
              <p className="hx-sub">
                Welcly turns the pages you already have into a chatbot that
                answers visitors in seconds, shows the page it used, and says “I
                don’t know” instead of guessing.
              </p>
              <div className="hx-create">
                <CreateMae compact />
              </div>
              <p className="hx-fine">
                Free to start, no card.{" "}
                <Link href="/example">Try the sample shop</Link>
              </p>
            </div>
            <HeroLive />
          </div>
        </section>

        {/* Scroll story: the conversation plays out on the phone */}
        <section className="ap-story" aria-label="How a conversation goes">
          <div className="ap-story-stage">
            <ol className="ap-caps">
              {STORY.map(([t, b], i) => (
                <li key={t} data-cap={i}>
                  <span className="ap-cap-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{t}</h3>
                  <p>{b}</p>
                </li>
              ))}
            </ol>
            <div className="ap-hero-phone">
              <PhoneChat />
            </div>
          </div>
        </section>

        {/* Manifesto, lit word by word */}
        <section className="ap-read" aria-label="What Welcly does">
          <p className="ap-words">
            {MANIFESTO.split(" ").map((w, i) => (
              <span className="w" key={i}>
                {w}{" "}
              </span>
            ))}
          </p>
        </section>

        {/* Tiles */}
        <section className="ap-tiles" id="how" aria-labelledby="tiles-t">
          <div className="ap-in">
            <h2 id="tiles-t" className="ap-sec-t">
              Get the highlights.
            </h2>
            <div className="ap-grid">
              <article className="ap-tile is-wide">
                <div>
                  <h3>Every answer shows its page.</h3>
                  <p>
                    Visitors can open the exact page an answer came from. So can
                    you.
                  </p>
                </div>
                <LiveCite />
              </article>
              <article className="ap-tile is-dark">
                <LiveSetup />
                <h3>From pasting your website to a working chatbot.</h3>
              </article>
              <article className="ap-tile">
                <h3>Public pages only.</h3>
                <p>
                  Only the site you paste. Nothing behind a login, nothing from
                  the rest of the internet.
                </p>
                <LiveCrawl />
              </article>
              <article className="ap-tile">
                <h3>Speaks their language.</h3>
                <p>Pages in one language, visitors in many.</p>
                <LiveLangs />
              </article>
              <article className="ap-tile">
                <h3>Answer once.</h3>
                <p>
                  Questions it couldn’t answer are grouped in your Studio. Write
                  the answer once.
                </p>
                <LiveInbox />
              </article>
            </div>
          </div>
        </section>

        {/* I don't know. */}
        <section className="ap-idk" aria-labelledby="idk-t">
          <h2 id="idk-t" className="ap-idk-word">
            I don’t know.
          </h2>
          <p className="ap-idk-sub">
            Three words most chatbots never say. When your pages don’t have the
            answer, Welcly says so, and takes an email so you can reply.
          </p>
        </section>

        {/* Studio on a laptop */}
        <section className="ap-studio" aria-labelledby="studio-t">
          <div className="ap-in ap-center">
            <h2 id="studio-t" className="ap-sec-t">
              Studio. Calm by design.
            </h2>
            <p className="ap-lede">
              See what visitors asked, reply to anyone who left an email, and
              leave out any page. Your live chatbot sits beside every screen.
            </p>
          </div>
          <div className="ap-laptop">
            <div className="ap-laptop-lid">
              <Image
                src="/studio/light-home.jpg"
                alt="Welcly Studio: a setup checklist for Northbank Coffee, with the live chatbot beside it."
                width={2160}
                height={1350}
                sizes="(max-width: 1100px) 92vw, 1000px"
              />
            </div>
            <div className="ap-laptop-base" aria-hidden="true" />
          </div>
        </section>

        {/* Try */}
        <section className="ap-try" id="try" aria-labelledby="try-t">
          <div className="ap-in ap-center">
            <h2 id="try-t" className="ap-sec-t">
              Try it yourself.
            </h2>
            <p className="ap-lede">
              A sample coffee shop. Pick a question and watch it find the
              sentence first.
            </p>
          </div>
          <div className="ap-in">
            <CounterDemo />
          </div>
        </section>

        <Quotes />

        {/* Start */}
        <section className="ap-start" id="start" aria-labelledby="start-t">
          <div className="ap-in ap-center">
            <h2 id="start-t" className="ap-sec-t">
              Paste your website.
              <br />
              <span className="ap-grey">That’s the whole setup.</span>
            </h2>
            <div className="ap-create">
              <CreateMae />
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="ap-prices" id="pricing" aria-labelledby="prices-t">
          <div className="ap-in ap-center">
            <h2 id="prices-t" className="ap-sec-t">
              Which plan is right for you?
            </h2>
            <p className="ap-lede">Start free. Paid plans are coming soon.</p>
          </div>
          <div className="ap-in">
            <ul className="ap-plans">
              {plans.map(([name, price, per, items]) => (
                <li key={name}>
                  <h3>{name}</h3>
                  <p className="ap-price">{price}</p>
                  <p className="ap-per">{per}</p>
                  <ul>
                    {items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <p className="ap-center ap-note">
              <Link className="ap-more" href="/pricing">
                Compare all plans
              </Link>
            </p>
          </div>
        </section>

        {/* Questions */}
        <section className="ap-faq" aria-labelledby="faq-t">
          <div className="ap-in ap-faq-in">
            <h2 id="faq-t" className="ap-sec-t">
              Questions? Answers.
            </h2>
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
      <AppleMotion />
    </div>
  );
}
