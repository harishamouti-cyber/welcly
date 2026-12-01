import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { CreateMae } from "@/components/create-mae";
import { CounterDemo } from "@/components/book/counter-demo";
import { HeroShot } from "@/components/dark/hero-shot";
import { Spotlight } from "@/components/dark/spotlight";
import { Quotes } from "@/components/home/quotes";
import { PLAN_LIMITS } from "@/lib/plans";
import "./dark.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const PLATFORMS = [
  "Shopify",
  "Squarespace",
  "Wix",
  "WordPress",
  "Webflow",
  "Framer",
];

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
    "What happens when my site changes?",
    "Press Resync and it reads your pages again, or let it resync daily or weekly.",
  ],
  [
    "Does it reply in other languages?",
    "Yes. It replies in the visitor’s language, even when your pages are in one language.",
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
      "$0",
      "Free while you try it",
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
    <div className="dk">
      <SiteHeader tone="hero" />
      <main id="main">
        <section className="dk-hero" aria-labelledby="dk-h1">
          <div className="dk-in dk-hero-copy">
            <Link className="dk-pill" href="/example">
              <span className="dk-pill-dot" aria-hidden="true" />
              Try the sample shop, no sign-up
            </Link>
            <h1 id="dk-h1">
              The chatbot that only says what your website says.
            </h1>
            <p className="dk-sub">
              Paste your website. Welcly reads your public pages and answers
              visitors with the page each answer came from. If it isn’t written
              down, it says “I don’t know.”
            </p>
            <div className="dk-create" id="start">
              <CreateMae compact />
            </div>
          </div>
          <div className="dk-in">
            <HeroShot />
          </div>
        </section>

        <section className="dk-platforms" aria-label="Works on">
          <p>Works on any site you can paste one line into</p>
          <ul>
            {PLATFORMS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>

        <section className="dk-sec" id="how" aria-labelledby="bento-t">
          <div className="dk-in">
            <div className="dk-head">
              <h2 id="bento-t">Built so you can trust every answer.</h2>
              <p>
                Most chatbots guess. Welcly answers only from pages you
                published, shows where each answer came from, and hands the rest
                to you.
              </p>
            </div>
            <div className="dk-bento">
              <article className="dk-card is-wide">
                <div className="dk-card-ui">
                  <p className="ui-q">Can I return an opened bag?</p>
                  <div className="ui-a">
                    <p>Only unopened bags can be returned, within 30 days.</p>
                    <p className="ui-src">northbank.coffee/shipping</p>
                  </div>
                </div>
                <h3>Every answer shows its page</h3>
                <p>
                  Visitors can open the exact page an answer came from. So can
                  you.
                </p>
              </article>
              <article className="dk-card">
                <div className="dk-card-ui">
                  <p className="ui-q">Do you sell gift cards?</p>
                  <div className="ui-a">
                    <p>I don’t know. It isn’t on the site. Leave your email?</p>
                  </div>
                </div>
                <h3>It never guesses</h3>
                <p>
                  No invented prices or policies. It asks for an email instead.
                </p>
              </article>
              <article className="dk-card">
                <div className="dk-card-ui ui-list">
                  <p>
                    <span>Shipping and returns</span>
                    <i className="is-on">In</i>
                  </p>
                  <p>
                    <span>Wholesale prices</span>
                    <i>Out</i>
                  </p>
                  <p>
                    <span>Café hours</span>
                    <i className="is-on">In</i>
                  </p>
                </div>
                <h3>You choose what it reads</h3>
                <p>
                  Public pages on your site only. Leave any page out with one
                  click.
                </p>
              </article>
              <article className="dk-card">
                <div className="dk-card-ui ui-list">
                  <p>
                    <span>Do you sell gift cards?</span>
                    <b>6×</b>
                  </p>
                  <p>
                    <span>Is the decaf Swiss Water?</span>
                    <b>3×</b>
                  </p>
                  <p>
                    <span>Delivery to Lisbon?</span>
                    <b>2×</b>
                  </p>
                </div>
                <h3>Answer once, it remembers</h3>
                <p>
                  Missed questions are grouped in your Studio. Write the answer
                  once.
                </p>
              </article>
              <article className="dk-card">
                <div className="dk-card-ui">
                  <p className="ui-q">¿Hacen envíos a México?</p>
                  <div className="ui-a">
                    <p>
                      La página de envíos no lo menciona. ¿Me deja su correo?
                    </p>
                  </div>
                </div>
                <h3>Replies in their language</h3>
                <p>Your pages in one language, your visitors in many.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="dk-sec dk-try" id="try" aria-labelledby="try-t">
          <div className="dk-in">
            <div className="dk-head is-center">
              <h2 id="try-t">Ask the sample shop.</h2>
              <p>
                Pick a question and watch it find the sentence on the page
                before it answers.
              </p>
            </div>
            <div className="dk-try-stage">
              <CounterDemo />
            </div>
          </div>
        </section>

        <section className="dk-sec" aria-labelledby="studio-t">
          <div className="dk-in dk-split">
            <div>
              <h2 id="studio-t">A Studio that stays quiet.</h2>
              <ul className="dk-ticks">
                <li>See what visitors asked this week</li>
                <li>Reply to anyone who left an email</li>
                <li>Answer missed questions once</li>
                <li>Resync when your site changes</li>
              </ul>
            </div>
            <figure className="dk-split-shot">
              <Image
                src="/studio/dark-knowledge.jpg"
                alt="Welcly Studio knowledge: every page the chatbot reads, each with a Leave out button."
                width={2160}
                height={1350}
                sizes="(max-width: 900px) 100vw, 60vw"
              />
            </figure>
          </div>
        </section>

        <Quotes />

        <section className="dk-sec" id="pricing" aria-labelledby="prices-t">
          <div className="dk-in">
            <div className="dk-head is-center">
              <h2 id="prices-t">Simple pricing.</h2>
              <p>
                One message is one message. No seat fees. Paid plans are coming
                soon.
              </p>
            </div>
            <ul className="dk-plans">
              {plans.map(([name, price, per, items]) => (
                <li
                  key={name}
                  className={`dk-card${name === "Pro" ? " is-pick" : ""}`}
                >
                  <h3>{name}</h3>
                  <p className="dk-price">
                    {price} <span>{per}</span>
                  </p>
                  <ul>
                    {items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <p className="dk-note">
              <Link href="/pricing">Compare every plan</Link>
            </p>
          </div>
        </section>

        <section className="dk-sec" aria-labelledby="faq-t">
          <div className="dk-in dk-faq">
            <h2 id="faq-t">Questions</h2>
            <div>
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="dk-end" aria-labelledby="end-t">
          <div className="dk-in">
            <h2 id="end-t">Paste your website.</h2>
            <p>
              See it answer from your own pages in about a minute. Free, no
              card.
            </p>
            <div className="dk-create">
              <CreateMae />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
      <Spotlight />
    </div>
  );
}
