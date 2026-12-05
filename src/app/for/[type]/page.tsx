import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PACKS, type BusinessType } from "@/lib/business-types";
import { PLAN_LIMITS } from "@/lib/plans";

type Audience = {
  type: BusinessType;
  noun: string;
  title: string;
  lede: string;
  pages: string;
  /** An example conversation: shopper, then the chatbot quoting a page. */
  chat: Array<{ q: string; a: string; source: string }>;
  unknown: { q: string; a: string };
};

const AUDIENCES: Record<string, Audience> = {
  salons: {
    type: "salon",
    noun: "salons and spas",
    title: "A chatbot for salons that answers from your own price list",
    lede: "Clients ask the same things at all hours: how much, when you’re open, can they book, what happens if they cancel. Welcly answers from your own website, quotes the page it used, and passes anything else to you with the client’s email.",
    pages:
      "your price list, booking page, opening hours and cancellation policy",
    chat: [
      {
        q: "How much is a cut and blow-dry?",
        a: "A cut and blow-dry is £48 with a senior stylist.",
        source: "Prices",
      },
      {
        q: "What if I need to cancel?",
        a: "Please give us 24 hours’ notice. Late cancellations are charged 50% of the treatment.",
        source: "Booking policy",
      },
    ],
    unknown: {
      q: "Can you do my wedding hair in Rome?",
      a: "I can’t find that on the salon’s pages. Leave your email and the team will reply.",
    },
  },
  cafes: {
    type: "cafe",
    noun: "cafés and restaurants",
    title: "A chatbot for cafés that knows your hours, menu and house rules",
    lede: "Opening hours, vegan options, dogs, booking a table: guests ask before they visit. Welcly answers from your own website in a second and tells them which page it came from.",
    pages: "your menu, opening hours, booking page and visiting information",
    chat: [
      {
        q: "Are dogs welcome?",
        a: "Well-behaved dogs are welcome on the terrace and in the front room.",
        source: "Visit us",
      },
      {
        q: "Do you have vegan options?",
        a: "Every day we have two vegan cakes and oat or soy milk at no extra cost.",
        source: "Menu",
      },
    ],
    unknown: {
      q: "Can I bring my own birthday cake?",
      a: "The café’s pages don’t say. Leave your email and they’ll let you know.",
    },
  },
  clinics: {
    type: "clinic",
    noun: "clinics and practices",
    title: "A chatbot for clinics that only repeats what your website says",
    lede: "Patients want to know how to book, what a first appointment costs and whether you take their insurance. Welcly answers only from your published pages, in a professional tone, and never gives medical advice of its own.",
    pages:
      "your appointments page, fees, insurance information and opening hours",
    chat: [
      {
        q: "How much is a first appointment?",
        a: "An initial assessment is £65 and lasts 45 minutes.",
        source: "Fees",
      },
      {
        q: "Do you accept insurance?",
        a: "We are registered with Bupa, AXA Health and Vitality.",
        source: "Insurance",
      },
    ],
    unknown: {
      q: "Is my knee pain serious?",
      a: "I can only share what’s on the clinic’s website, so I can’t answer that. Leave your email and the clinic will contact you, or call them for urgent help.",
    },
  },
  boutiques: {
    type: "boutique",
    noun: "clothing and gift shops",
    title:
      "A chatbot for boutiques that knows your sizes, delivery and returns",
    lede: "Size guides, delivery times, returns and international shipping are most of what shoppers ask before buying. Welcly answers from your own pages and product catalog, with the real photo, price and stock.",
    pages:
      "your size guide, delivery and returns pages, and your product catalog",
    chat: [
      {
        q: "Do you ship to Canada?",
        a: "Yes, we ship to Canada. Delivery takes 5 to 8 working days and costs £12.",
        source: "Delivery",
      },
      {
        q: "Can I return a dress?",
        a: "You can return unworn items within 30 days for a full refund.",
        source: "Returns",
      },
    ],
    unknown: {
      q: "Will this dress be restocked in June?",
      a: "The shop’s pages don’t say. Leave your email and you’ll hear as soon as it’s back.",
    },
  },
  studios: {
    type: "studio",
    noun: "yoga, pilates and fitness studios",
    title: "A chatbot for studios that knows your timetable, prices and rules",
    lede: "New students ask how to book, what to bring and whether there’s a beginners’ class. Welcly answers from your own website and sends anything else to you with their email.",
    pages:
      "your timetable, prices, beginners’ information and cancellation policy",
    chat: [
      {
        q: "Is there a class for beginners?",
        a: "Our Foundations class on Tuesdays at 6pm is made for beginners.",
        source: "Classes",
      },
      {
        q: "What should I bring?",
        a: "Mats are provided. Bring water and wear something comfortable.",
        source: "First visit",
      },
    ],
    unknown: {
      q: "Can I bring my baby to class?",
      a: "I can’t find that on the studio’s pages. Leave your email and they’ll reply.",
    },
  },
};

export function generateStaticParams() {
  return Object.keys(AUDIENCES).map((type) => ({ type }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ type: string }>;
}): Promise<Metadata> {
  const a = AUDIENCES[(await params).type];
  if (!a) return {};
  return {
    alternates: { canonical: `/for/${(await params).type}` },
    title: a.title,
    description: a.lede,
  };
}

export default async function ForPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const a = AUDIENCES[(await params).type];
  if (!a) notFound();
  const questions = PACKS[a.type].questions.map(([, q]) => q);
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>{a.title}</h1>
          <p>{a.lede}</p>
        </section>

        <section
          className="band is-tight for-split"
          aria-labelledby="for-example"
        >
          <div>
            <h2 id="for-example">What it sounds like</h2>
            <p>
              An example conversation. Your chatbot reads {a.pages}, and quotes
              them word for word.
            </p>
            <h3 className="for-sub">Questions it is set up for</h3>
            <ul className="for-questions">
              {questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <p className="small muted">
              Each one is only offered when your pages actually cover it.
            </p>
          </div>
          <figure className="for-chat" aria-label="Example conversation">
            {a.chat.map((m) => (
              <div key={m.q} className="for-turn">
                <p className="for-q">{m.q}</p>
                <p className="for-a">
                  {m.a}
                  <span className="for-source">From: {m.source}</span>
                </p>
              </div>
            ))}
            <div className="for-turn">
              <p className="for-q">{a.unknown.q}</p>
              <p className="for-a is-unknown">{a.unknown.a}</p>
            </div>
            <figcaption className="small muted">
              Example conversation with made-up details.
            </figcaption>
          </figure>
        </section>

        <section className="band is-tight" aria-labelledby="for-why">
          <div className="band-head">
            <h2 id="for-why">Why {a.noun} use Welcly</h2>
          </div>
          <ul className="for-points">
            <li>
              <strong>Nothing invented.</strong> Every answer is checked against
              your pages before it is shown. If no page says it, the chatbot
              says so and takes an email.
            </li>
            <li>
              <strong>Any website.</strong> Wix, Squarespace, WordPress,
              Shopify, Webflow or your own. One line of code, with a guide for
              each.
            </li>
            <li>
              <strong>It keeps up.</strong> It re-reads your site on a schedule,
              shows you any answer that changed, and warns you when two of your
              pages disagree.
            </li>
            <li>
              <strong>Free to start.</strong> {PLAN_LIMITS.draft.messages}{" "}
              messages a month on the Free plan, no card.
            </li>
          </ul>
        </section>

        <section className="closing">
          <h2>Paste your website. See it answer in a minute.</h2>
          <div className="closing-actions">
            <Link className="btn" href="/#shop-url">
              Create my chatbot
            </Link>
            <Link className="btn secondary" href="/example">
              Try the sample café
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
