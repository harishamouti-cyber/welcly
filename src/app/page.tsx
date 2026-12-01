import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { CreateMae } from "@/components/create-mae";
import { CounterDemo } from "@/components/book/counter-demo";
import { Quotes } from "@/components/home/quotes";
import { PLAN_LIMITS } from "@/lib/plans";
import "./book.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const CHAPTERS = [
  ["I", "Paste your website", "ch-paste"],
  ["II", "It reads only what you published", "ch-reads"],
  ["III", "Every answer shows its page", "ch-answers"],
  ["IV", "When the page is silent, it says so", "ch-silent"],
  ["V", "You answer once, it remembers", "ch-learns"],
  ["VI", "In their language, in your voice", "ch-voice"],
] as const;

const SHOPS = [
  ["cafe.jpg", "A café", "Opening hours, oat milk, the Sunday menu."],
  ["salon.jpg", "A salon", "Prices, free slots, what to bring."],
  ["boutique-clean.jpg", "A boutique", "Sizing, stock, returns."],
  ["clinic.jpg", "A practice", "Insurance, parking, first visits."],
  ["studio.jpg", "A workshop", "Lead times, custom orders, delivery."],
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
    "Does it work on Shopify, Squarespace or Wix?",
    "Yes. It works anywhere you can paste one line of HTML: Shopify, Squarespace, Wix, WordPress, Webflow, Framer or your own site.",
  ],
  [
    "Can I try before paying?",
    "Yes. Create a chatbot with no card, and claim it with your email when you want to keep it.",
  ],
] as const;

function Chapter({
  n,
  id,
  title,
  lead,
  children,
  figure,
  tone,
}: {
  n: string;
  id: string;
  title: string;
  lead: string;
  children?: React.ReactNode;
  figure: React.ReactNode;
  tone?: "stone" | "ink";
}) {
  return (
    <section
      className={`bk-ch${tone ? ` is-${tone}` : ""}${["II", "IV", "VI"].includes(n) ? " is-flip" : ""}`}
      id={id}
      aria-labelledby={`${id}-t`}
    >
      <div className="bk-ch-grid">
        <header className="bk-ch-head">
          <p className="bk-num" aria-hidden="true">
            {n}
          </p>
          <h2 id={`${id}-t`}>
            <span className="sr-only">Chapter {n}: </span>
            {title}
          </h2>
          <p className="bk-lead">{lead}</p>
          {children}
        </header>
        <figure className="bk-fig">{figure}</figure>
      </div>
    </section>
  );
}

export default function Home() {
  const { draft, pro, growth, scale } = PLAN_LIMITS;
  const plans = [
    [
      "Draft",
      "$0",
      "free while you try it",
      `${draft.chatbots} chatbot, ${draft.messages} messages a month`,
    ],
    [
      "Pro",
      `$${pro.priceUsd}`,
      "a month",
      `${pro.chatbots} chatbots, ${pro.messages.toLocaleString("en-US")} messages`,
    ],
    [
      "Growth",
      `$${growth.priceUsd}`,
      "a month",
      `${growth.chatbots} chatbots, ${growth.messages.toLocaleString("en-US")} messages, Shopify sync`,
    ],
    [
      "Scale",
      `$${scale.priceUsd}`,
      "a month",
      `${scale.chatbots} chatbots, ${scale.messages.toLocaleString("en-US")} messages, team invites`,
    ],
  ] as const;

  return (
    <div className="bk">
      <SiteHeader />
      <main id="main">
        {/* Title page */}
        <section className="bk-title" aria-labelledby="bk-h1">
          <div className="bk-title-copy">
            <p className="bk-kicker">A chatbot for your shop, made from your website</p>
            <h1 id="bk-h1" data-split>
              Your website already has the answers.
            </h1>
            <p className="bk-sub">
              Welcly reads the pages you already published and answers your
              visitors from them, with the page it came from. When a page
              doesn’t say, it says “I don’t know” and takes an email for you.
            </p>
            <div className="bk-create">
              <CreateMae />
            </div>
            <p className="bk-fine">
              Free to try, no card. Or{" "}
              <Link href="/grader">grade your store first</Link>.
            </p>
          </div>
          <div className="bk-title-demo">
            <CounterDemo />
            <p className="bk-caption">
              Click a question. Northbank Coffee is a sample shop.
            </p>
          </div>
        </section>

        {/* Contents */}
        <nav className="bk-toc" aria-labelledby="toc-t" id="how">
          <h2 id="toc-t">Contents</h2>
          <ol>
            {CHAPTERS.map(([n, title, id]) => (
              <li key={id}>
                <a href={`#${id}`}>
                  <span className="bk-toc-n">{n}</span>
                  <span className="bk-toc-t">{title}</span>
                  <span className="bk-leader" aria-hidden="true" />
                  <span className="bk-toc-go" aria-hidden="true">
                    Read
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <Chapter
          n="I"
          id="ch-paste"
          title="Paste your website"
          lead="That’s the whole setup. Welcly follows your links and reads every public page on that one site. It takes about a minute."
          figure={
            <div
              className="fx-card fx-crawl"
              aria-label="Example: pages Welcly found on a shop"
            >
              <p className="fx-field">northbank.coffee</p>
              <ul>
                <li>
                  <span>/shipping</span>
                  <span className="fx-ok">Read</span>
                </li>
                <li>
                  <span>/help</span>
                  <span className="fx-ok">Read</span>
                </li>
                <li>
                  <span>/products/house-espresso</span>
                  <span className="fx-ok">Read</span>
                </li>
                <li>
                  <span>/subscriptions</span>
                  <span className="fx-ok">Read</span>
                </li>
                <li>
                  <span>/account</span>
                  <span className="fx-no">Skipped, needs a login</span>
                </li>
              </ul>
              <p className="fx-foot">31 pages read in 48 seconds</p>
            </div>
          }
        />

        <Chapter
          n="II"
          id="ch-reads"
          title="It reads only what you published"
          tone="stone"
          lead="Public pages on the site you pasted, up to a page limit. Nothing behind a login, nothing from the rest of the internet. Leave out any page with one click."
          figure={
            <div
              className="fx-card fx-pages"
              aria-label="Example: the page list in Studio"
            >
              <p className="fx-h">Pages it reads</p>
              <ul>
                <li>
                  <span>Shipping and returns</span>
                  <span className="fx-toggle is-on">In</span>
                </li>
                <li>
                  <span>Wholesale price list</span>
                  <span className="fx-toggle">Left out</span>
                </li>
                <li>
                  <span>House Espresso, 250 g</span>
                  <span className="fx-toggle is-on">In</span>
                </li>
                <li>
                  <span>Café hours</span>
                  <span className="fx-toggle is-on">In</span>
                </li>
              </ul>
            </div>
          }
        />

        <Chapter
          n="III"
          id="ch-answers"
          title="Every answer shows its page"
          lead="Plain sentences taken from your own words, with a link to the page each answer came from. Your visitor can check it, and so can you."
          figure={
            <div
              className="fx-card fx-cite"
              aria-label="Example: an answer with its source"
            >
              <p className="fx-q">Can I return an opened bag?</p>
              <p className="fx-a">
                Only unopened bags can be returned, within 30 days.
              </p>
              <p className="fx-from">
                From <span>northbank.coffee/shipping</span>
              </p>
              <p className="fx-excerpt">
                Returns: <mark>unopened bags within 30 days</mark>.
                Subscriptions can be paused from your account page.
              </p>
            </div>
          }
        />

        <section className="bk-shops" aria-labelledby="shops-t">
          <h2 id="shops-t">Made for any shop with a website.</h2>
          <ul>
            {SHOPS.map(([src, name, asks]) => (
              <li key={src}>
                <Image
                  src={`/photos/${src}`}
                  alt=""
                  width={480}
                  height={600}
                  sizes="(max-width: 700px) 70vw, 20vw"
                />
                <p className="bk-shop-n">{name}</p>
                <p className="bk-shop-a">{asks}</p>
              </li>
            ))}
          </ul>
        </section>

        <Chapter
          n="IV"
          id="ch-silent"
          title="When the page is silent, it says so"
          tone="ink"
          lead="Most chatbots guess. Welcly doesn’t. If the answer isn’t on your pages, it says “I don’t know” and asks for an email, so a person can reply."
          figure={
            <div
              className="fx-card is-dark fx-idk"
              aria-label="Example: the chatbot declines to guess"
            >
              <p className="fx-q">Can you deliver to Lisbon by Friday?</p>
              <p className="fx-a">
                I don’t know. Northbank’s pages don’t say. Leave your email and
                they’ll reply today.
              </p>
              <p className="fx-email">
                <span>maria@correio.pt</span>
                <span className="fx-send">Sent to Northbank</span>
              </p>
            </div>
          }
        />

        <Chapter
          n="V"
          id="ch-learns"
          title="You answer once, it remembers"
          lead="Questions it couldn’t answer are grouped in your Studio. Write the answer once, or reply to the visitor, and it knows next time."
          figure={
            <div
              className="fx-card fx-missed"
              aria-label="Example: missed questions in Studio"
            >
              <p className="fx-h">Missed this week</p>
              <ul>
                <li>
                  <span>Do you sell gift cards?</span>
                  <span className="fx-count">asked 6 times</span>
                </li>
                <li>
                  <span>Is the decaf Swiss Water?</span>
                  <span className="fx-count">asked 3 times</span>
                </li>
                <li>
                  <span>Delivery to Lisbon?</span>
                  <span className="fx-count">asked twice</span>
                </li>
              </ul>
              <p className="fx-btn">Write the answer</p>
            </div>
          }
        />

        <Chapter
          n="VI"
          id="ch-voice"
          title="In their language, in your voice"
          tone="stone"
          lead="Your pages can be in one language and your visitors in many. It replies in theirs. You choose its name, welcome line, tone and colour."
          figure={
            <div
              className="fx-card fx-langs"
              aria-label="Example: replies in three languages"
            >
              <p className="fx-q">¿Hacen envíos a México?</p>
              <p className="fx-a">
                La página de envíos no lo menciona. ¿Me deja su correo?
              </p>
              <p className="fx-q">Êtes-vous ouverts le dimanche ?</p>
              <p className="fx-a">Oui, le dimanche de 9 h à 16 h.</p>
            </div>
          }
        />

        <Quotes />

        {/* Price list */}
        <section className="bk-prices" id="pricing" aria-labelledby="prices-t">
          <div className="bk-prices-head">
            <h2 id="prices-t">Price list</h2>
            <p>
              One message is one message on every plan. No seat fees, and it
              never goes silent at the limit. Paid plans are coming soon.
            </p>
          </div>
          <ul className="bk-price-rows">
            {plans.map(([name, price, per, what]) => (
              <li key={name}>
                <span className="bk-p-name">{name}</span>
                <span className="bk-p-what">{what}</span>
                <span className="bk-leader" aria-hidden="true" />
                <span className="bk-p-price">
                  {price} <small>{per}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className="bk-prices-foot">
            <Link href="/pricing">Compare every plan</Link>
          </p>
        </section>

        {/* Notes */}
        <section className="bk-notes" aria-labelledby="notes-t">
          <h2 id="notes-t">Notes</h2>
          <div className="bk-notes-list">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Colophon / closing */}
        <section className="bk-end" aria-labelledby="end-t">
          <h2 id="end-t">Paste your website.</h2>
          <p>See it answer from your own pages in about a minute.</p>
          <div className="bk-create">
            <CreateMae compact />
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
