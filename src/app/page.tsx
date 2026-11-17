import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateMae } from "@/components/create-mae";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
import { MaeReadStory } from "@/components/home/mae-read-story";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FAQ = [
  {
    q: "Do I need to write answers myself?",
    a: "No. Paste your website. Welcly reads the public pages you already published and Mae answers from those words.",
  },
  {
    q: "Will Mae invent prices or shipping rules?",
    a: "No. If a fact is not on your site, Mae says she does not know and can take an email instead.",
  },
  {
    q: "Can I try before paying?",
    a: "Yes. Create a chatbot with no card. Claim it with your email when you want to keep it.",
  },
  {
    q: "Where does Mae appear?",
    a: "On your site with one script tag, or as a public link you can share anywhere.",
  },
];

const BEATS = [
  {
    n: "01",
    title: "Paste the site.",
    body: "Welcly reads the public pages — shipping, hours, the mug at $28 — and nothing behind a login.",
  },
  {
    n: "02",
    title: "Mae learns the words.",
    body: "She answers only from those pages. If the sentence is not there, she says she does not know.",
  },
  {
    n: "03",
    title: "She docks on your site.",
    body: "One script. The same chat you preview in Studio: bookings, missed questions, and a lead when she should ask.",
  },
];

export default function Home() {
  return (
    <div className="edition">
      <SiteHeader tone="ink" />
      <main id="main">
        <section className="ed-hero">
          <p className="ed-kicker">
            <span>01</span> A chatbot for the shop
          </p>
          <h1>
            Mae answers
            <br />
            from the site
            <br />
            <em>you already wrote.</em>
          </h1>
          <div className="ed-hero-foot">
            <p className="ed-hero-quote">Do you ship to Canada?</p>
            <div>
              <p className="ed-hero-note">
                Paste any public URL. Welcly builds the shop’s chatbot. Mae
                answers visitors from your own words, and asks for an email or
                phone when she should not guess.
              </p>
              <CreateMae />
            </div>
          </div>
        </section>

        <MaeReadStory />

        <section className="ed-beats" aria-label="How a shop chatbot is made">
          {BEATS.map((beat) => (
            <article key={beat.n}>
              <span>{beat.n}</span>
              <h2>{beat.title}</h2>
              <p>{beat.body}</p>
            </article>
          ))}
        </section>

        <section className="ed-limits" aria-labelledby="limits-heading">
          <p className="ed-kicker">
            <span>02</span> What she will not do
          </p>
          <h2 id="limits-heading">
            Mae will not
            <br />
            <em>pretend.</em>
          </h2>
          <ul>
            <li>
              <h3>No invented hours or prices.</h3>
              <p>If the sentence is not on your site, it is not in the answer.</p>
            </li>
            <li>
              <h3>No live stock.</h3>
              <p>Mae knows the pages she read, not the shelf in this minute.</p>
            </li>
            <li>
              <h3>No order lookup.</h3>
              <p>She cannot see a parcel. She can take an email so you can.</p>
            </li>
          </ul>
        </section>

        <section className="ed-price" id="pricing">
          <div>
            <p className="ed-kicker">
              <span>03</span> Pricing
            </p>
            <h2>
              Draft is free.
              <br />
              Pro is <em>$24</em>.
            </h2>
            <p>One shop. Up to 1,000 messages on Pro. Hide “Powered by Welcly” when you pay.</p>
          </div>
          <Link className="btn" href="/pricing">
            See both allowances
            <Arrow />
          </Link>
        </section>

        <section className="ed-faq" aria-labelledby="faq-heading">
          <h2 id="faq-heading">
            Questions,
            <br />
            <em>answered.</em>
          </h2>
          <div>
            {FAQ.map((item, index) => (
              <details key={item.q}>
                <summary>
                  <span>0{index + 1}</span>
                  {item.q}
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="ed-word" aria-hidden="true">
          Welcly
        </p>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
