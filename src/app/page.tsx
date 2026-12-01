import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { CreateMae } from "@/components/create-mae";
import { CounterDemo } from "@/components/book/counter-demo";
import { FilmHero } from "@/components/cine/film-hero";
import { Quotes } from "@/components/home/quotes";
import { PLAN_LIMITS } from "@/lib/plans";
import "./cine.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const STEPS = [
  [
    "Paste your website",
    "Any site you own: Shopify, Squarespace, Wix, WordPress or your own.",
  ],
  [
    "It reads your public pages",
    "Only that site, only pages anyone can see. About a minute.",
  ],
  [
    "Put one line on your site",
    "Copy one script tag. It shows up in the corner, in your colours.",
  ],
] as const;

const PROMISES = [
  [
    "Every answer shows its page",
    "Visitors can open the exact page an answer came from. So can you.",
  ],
  [
    "It never guesses a price",
    "If a fact isn’t on your pages, it says “I don’t know” and asks for an email.",
  ],
  [
    "Nothing behind a login",
    "Public pages on the site you pasted. Nothing from the rest of the internet.",
  ],
] as const;

const SHOPS = [
  ["cafe.jpg", "Cafés", "Hours, oat milk, the Sunday menu."],
  ["salon.jpg", "Salons", "Prices, free slots, what to bring."],
  ["boutique-clean.jpg", "Boutiques", "Sizing, stock, returns."],
  ["clinic.jpg", "Practices", "Insurance, parking, first visits."],
  ["studio.jpg", "Workshops", "Lead times, custom orders."],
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
      `${draft.chatbots} chatbot`,
      `${draft.messages} messages a month`,
    ],
    [
      "Pro",
      `$${pro.priceUsd}`,
      "a month",
      `${pro.chatbots} chatbots`,
      `${pro.messages.toLocaleString("en-US")} messages a month`,
    ],
    [
      "Growth",
      `$${growth.priceUsd}`,
      "a month",
      `${growth.chatbots} chatbots`,
      `${growth.messages.toLocaleString("en-US")} messages, Shopify sync`,
    ],
    [
      "Scale",
      `$${scale.priceUsd}`,
      "a month",
      `${scale.chatbots} chatbots`,
      `${scale.messages.toLocaleString("en-US")} messages, team invites`,
    ],
  ] as const;

  return (
    <div className="cn">
      <SiteHeader tone="hero" />
      <main id="main">
        <FilmHero />

        <section className="cn-start" id="start" aria-labelledby="start-t">
          <div className="cn-in">
            <h2 id="start-t">Live on your site in a minute.</h2>
            <ol className="cn-steps">
              {STEPS.map(([t, b], i) => (
                <li key={t}>
                  <span className="cn-step-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{t}</h3>
                  <p>{b}</p>
                </li>
              ))}
            </ol>
            <div className="cn-create">
              <CreateMae />
            </div>
          </div>
        </section>

        <section className="cn-try" id="try" aria-labelledby="try-t">
          <div className="cn-in cn-try-grid">
            <div className="cn-try-copy">
              <h2 id="try-t">Ask it something.</h2>
              <p>
                This is a sample coffee shop. Pick a question and watch it find
                the sentence on the page before it answers. One question isn’t
                on the page.
              </p>
            </div>
            <CounterDemo />
          </div>
        </section>

        <section className="cn-promise" aria-labelledby="promise-t">
          <div className="cn-in">
            <h2 id="promise-t">
              No page,
              <br />
              no answer.
            </h2>
            <ul>
              {PROMISES.map(([t, b]) => (
                <li key={t}>
                  <h3>{t}</h3>
                  <p>{b}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="cn-studio" aria-labelledby="studio-t">
          <div className="cn-in">
            <div className="cn-head">
              <h2 id="studio-t">A quiet Studio for you.</h2>
              <p>
                See what visitors asked, answer the questions it couldn’t, and
                leave out any page. The live chatbot sits beside every screen.
              </p>
            </div>
            <div className="cn-shots">
              <figure>
                <Image
                  src="/studio/v8-home.jpg"
                  alt="Welcly Studio home: a setup checklist and the live chatbot beside it."
                  width={1440}
                  height={900}
                  sizes="(max-width: 900px) 100vw, 60vw"
                />
              </figure>
              <figure>
                <Image
                  src="/studio/v8-knowledge.jpg"
                  alt="Welcly Studio knowledge: every page the chatbot reads, each with a Leave out button."
                  width={1440}
                  height={900}
                  sizes="(max-width: 900px) 100vw, 40vw"
                />
              </figure>
            </div>
          </div>
        </section>

        <section className="cn-shops" aria-labelledby="shops-t">
          <div className="cn-in">
            <h2 id="shops-t">For any business with a website.</h2>
          </div>
          <ul>
            {SHOPS.map(([src, name, asks]) => (
              <li key={src}>
                <Image
                  src={`/photos/${src}`}
                  alt=""
                  width={560}
                  height={700}
                  sizes="(max-width: 700px) 72vw, 22vw"
                />
                <p className="cn-shop-n">{name}</p>
                <p className="cn-shop-a">{asks}</p>
              </li>
            ))}
          </ul>
        </section>

        <Quotes />

        <section className="cn-prices" id="pricing" aria-labelledby="prices-t">
          <div className="cn-in">
            <div className="cn-head">
              <h2 id="prices-t">Simple prices.</h2>
              <p>
                One message is one message on every plan, with no seat fees. It
                never goes silent at the limit. Paid plans are coming soon.
              </p>
            </div>
            <ul className="cn-plans">
              {plans.map(([name, price, per, bots, msgs]) => (
                <li
                  key={name}
                  className={name === "Pro" ? "is-pick" : undefined}
                >
                  <h3>{name}</h3>
                  <p className="cn-price">
                    {price} <span>{per}</span>
                  </p>
                  <p>{bots}</p>
                  <p>{msgs}</p>
                </li>
              ))}
            </ul>
            <p className="cn-note">
              <Link href="/pricing">Compare every plan</Link>
            </p>
          </div>
        </section>

        <section className="cn-faq" aria-labelledby="faq-t">
          <div className="cn-in cn-faq-grid">
            <h2 id="faq-t">Questions.</h2>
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

        <section className="cn-end" aria-labelledby="end-t">
          <Image
            className="cn-end-bg"
            src="/film/street-poster.jpg"
            alt=""
            fill
            sizes="100vw"
          />
          <div className="cn-in">
            <h2 id="end-t">Leave the lights on.</h2>
            <p>
              Paste your website and see it answer from your own pages in about
              a minute.
            </p>
            <div className="cn-create">
              <CreateMae compact />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
