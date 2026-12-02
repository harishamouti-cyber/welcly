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

// Key phrases get Welcly's highlighter as they are read, like a sentence being found on a page.
const MANIFESTO: Array<[string, boolean]> = [
  [
    "Welcly reads the pages you already published. It answers your visitors in",
    false,
  ],
  ["your own words,", true],
  ["at any hour. It shows", false],
  ["the page every answer came from.", true],
  ["And when the page is silent,", false],
  ["it says so.", true],
];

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

// Real results from evals/results (sites + holdout), run 1 Dec 2026. Update after each eval run.
const TEST = {
  total: 90,
  shops: 7,
  date: "1 December 2026",
  rows: [
    ["Right answer, with the page", 58, ""],
    [
      "Honest “I don’t know”",
      28,
      "The page didn’t have the answer, so it said so.",
    ],
    [
      "Missed",
      4,
      "It said “I don’t know” when the page did have the answer. We’d rather miss than invent.",
    ],
    ["Wrong", 0, ""],
    ["Made up", 0, ""],
  ] as Array<[string, number, string]>,
};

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
      <SiteHeader cta />
      <main id="main">
        {/* Hero */}
        <section className="hx" aria-labelledby="hx-h1">
          <div className="hx-in">
            <div className="hx-copy">
              <p className="hx-eyebrow">
                A chatbot for shops, built only from your own website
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

        {/* Manifesto: read word by word, key phrases highlighted */}
        <section className="ap-read" aria-label="What Welcly does">
          <p className="ap-words">
            {MANIFESTO.flatMap(([text, key], k) =>
              text.split(" ").map((w, i) => (
                <span className={key ? "w is-key" : "w"} key={`${k}-${i}`}>
                  {w}
                  {key ? <i className="w-hl" aria-hidden="true" /> : null}{" "}
                </span>
              )),
            )}
          </p>
        </section>

        {/* Tiles */}
        <section className="ap-tiles" id="how" aria-labelledby="tiles-t">
          <div className="ap-in">
            <h2 id="tiles-t" className="ap-sec-t">
              What it does on a real shop site.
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
          <div className="ap-idk-bubble">
            <h2 id="idk-t" className="ap-idk-word">
              I don’t know.
            </h2>
          </div>
          <p className="ap-idk-sub">
            Three words most chatbots never say. When your pages don’t have the
            answer, Welcly says so, and takes an email so you can reply.
          </p>
        </section>

        {/* Same question, two chatbots */}
        <section className="pf-vs" aria-labelledby="vs-t">
          <div className="ap-in">
            <h2 id="vs-t" className="ap-sec-t ap-center">
              Same question. Two chatbots.
            </h2>
            <p className="ap-lede ap-center">
              A visitor asks about something the shop never wrote down.
            </p>
            <div className="pf-vs-grid">
              <figure className="pf-vs-col is-guess">
                <figcaption>A chatbot that guesses</figcaption>
                <p className="pf-q">Can I return sale items?</p>
                <p className="pf-a">
                  Yes! You can return any item within 30 days for a full refund.
                </p>
                <p className="pf-flag">
                  Not on the shop’s pages. The visitor now expects a refund.
                </p>
              </figure>
              <figure className="pf-vs-col is-welcly">
                <figcaption>Welcly</figcaption>
                <p className="pf-q">Can I return sale items?</p>
                <p className="pf-a">
                  I don’t know. The returns page doesn’t mention sale items, so
                  I won’t guess. Leave your email and Northbank will reply.
                </p>
                <p className="pf-flag">
                  What the returns page says: “Unopened bags within 30 days.”
                </p>
              </figure>
            </div>
          </div>
        </section>

        {/* Real test results */}
        <section className="pf-test" aria-labelledby="test-t">
          <div className="ap-in pf-test-in">
            <div className="pf-test-copy">
              <h2 id="test-t" className="ap-sec-t">
                We try to make it lie.
              </h2>
              <p>
                Before every release we ask it {TEST.total} questions about{" "}
                {TEST.shops} sample businesses, including questions their pages
                can’t answer. This is the latest run, misses included.
              </p>
              <p className="pf-date">Run on {TEST.date}.</p>
            </div>
            <div className="pf-results">
              <p className="pf-zero">
                <span>0</span> made-up answers out of {TEST.total}
              </p>
              <ul>
                {TEST.rows.map(([label, n, note]) => (
                  <li key={label}>
                    <div className="pf-row-top">
                      <span>{label}</span>
                      <b>{n}</b>
                    </div>
                    <div className="pf-bar" aria-hidden="true">
                      <i style={{ transform: `scaleX(${n / TEST.total})` }} />
                    </div>
                    {note ? <p className="pf-note">{note}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Studio on a laptop */}
        <section className="ap-studio" aria-labelledby="studio-t">
          <div className="ap-in ap-center">
            <h2 id="studio-t" className="ap-sec-t">
              You see what people asked.
            </h2>
            <p className="ap-lede">
              See what visitors asked, reply to anyone who left an email, and
              leave out any page. Your live chatbot sits beside every screen.
            </p>
          </div>
          <div className="ap-laptop">
            <div className="ap-window">
              <p className="ap-window-bar" aria-hidden="true">
                <span>app.welcly.com/studio</span>
              </p>
              <Image
                src="/studio/light-home.jpg"
                alt="Welcly Studio: a setup checklist for Northbank Coffee, with the live chatbot beside it."
                width={2160}
                height={1350}
                sizes="(max-width: 1100px) 92vw, 1000px"
              />
            </div>
          </div>
        </section>

        {/* Try */}
        <section className="ap-try" id="try" aria-labelledby="try-t">
          <div className="ap-in ap-center">
            <h2 id="try-t" className="ap-sec-t">
              Ask the sample shop.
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
              Pricing
            </h2>
            <p className="ap-lede">Start free. Paid plans are coming soon.</p>
          </div>
          <div className="ap-in">
            <ul className="ap-plans">
              {plans.map(([name, price, per, items]) => (
                <li key={name}>
                  <p className={`pf-avail${name === "Draft" ? " is-now" : ""}`}>
                    {name === "Draft" ? "Available now" : "Coming soon"}
                  </p>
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
              Before you paste your site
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
