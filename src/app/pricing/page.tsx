import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";
import { FoundingForm } from "@/components/founding-form";
import { emailConfigured } from "@/lib/email";

export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  title: "Pricing",
  description: `Build a Welcly chatbot for your shop free. Pro is $24 a month (coming soon) for ${PLAN_LIMITS.pro.chatbots} chatbots, ${PLAN_LIMITS.pro.messages.toLocaleString("en-US")} flat 1:1 messages, and badge removal included.`,
};

const draft = PLAN_LIMITS.draft;
const pro = PLAN_LIMITS.pro;
const growth = PLAN_LIMITS.growth;
const scale = PLAN_LIMITS.scale;

/** Feature rows: [label, draft, pro, growth, scale]. true = included, string = amount. */
const ROWS: [string, boolean | string, boolean | string, boolean | string, boolean | string][] = [
  ["Chatbots on the account", String(draft.chatbots), String(pro.chatbots), String(growth.chatbots), String(scale.chatbots)],
  [
    "Messages a month, shared",
    String(draft.messages),
    pro.messages.toLocaleString("en-US"),
    growth.messages.toLocaleString("en-US"),
    scale.messages.toLocaleString("en-US"),
  ],
  ["Answers only from your public pages, with verbatim sources", true, true, true, true],
  ["Says I don’t know and takes an email when a page is silent", true, true, true, true],
  ["Exact product cards with real photos, prices & add-to-cart", true, true, true, true],
  ["Attributed sales & cart value tracking", true, true, true, true],
  ["Direct inbox reply & 1-click knowledge teaching", true, true, true, true],
  [
    emailConfigured() ? "Booking slots, lead capture & Monday report email" : "Booking slots & lead capture",
    true,
    true,
    true,
    true,
  ],
  ["Resync on demand, daily or weekly + Shopify webhooks", true, true, true, true],
  ["Team members, CSV/Q&A import, API & signed webhooks", true, true, true, true],
  ["Hide the Powered by Welcly link", false, true, true, true],
];

const FAQ = [
  ["Is there a free plan?", `Yes. The Free plan includes ${draft.chatbots} chatbot and ${draft.messages} messages a month. No card.`],
  ["Do I need a Shopify store?", "No. Welcly works from the public pages of any website: a store, a practice, a studio, an agency, a venue. Shopify stores also get product cards, add-to-cart links, and optional order lookup."],
  ["What counts as a message?", "One visitor message counts as one message. No credits, no model multipliers, and no surprises. The allowance is shared across all chatbots on your account and resets each calendar month."],
  ["What happens when the allowance runs out?", "Your chatbot never goes silent. It switches to search-only mode (verified quotes directly from your pages, product cards, and email capture) and lets you know until the limit resets next month."],
  ["Is removing the Welcly badge extra?", "No. Hiding the Powered by Welcly link is included in Pro at $24/month. There is no separate branding add-on."],
  ["What is the made-up answer promise?", "On any paid plan, if your chatbot tells a shopper something your pages and your added answers don’t say, send us the chat. We refund that month in full. Every answer is checked against your pages before it is shown, so we expect to pay this rarely."],
  ["When can I pay for Pro?", "Pro ($24/month) is coming soon. Start on the Free plan now. No payment is collected yet."],
] as const;

function Cell({ v }: { v: boolean | string }) {
  if (typeof v === "string") return <span className="pt-num">{v}</span>;
  return v ? (
    <span className="pt-yes">
      <span className="sr-only">Included</span>
    </span>
  ) : (
    <span className="pt-no">
      <span className="sr-only">Not included</span>
    </span>
  );
}

export default function Pricing() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Start free. Grow without per-resolution surprises.</h1>
          <p>Flat 1:1 message pricing across every tier, no seat fees, and the Free plan needs no card.</p>
        </section>

        <section className="band is-tight" aria-label="Plans">
          <div className="plans plans-four">
            <article className="plan">
              <h2>Free</h2>
              <p className="price">$0</p>
              <p className="plan-sub">Free while you try it</p>
              <ul>
                <li>{draft.chatbots} chatbot</li>
                <li>{draft.messages} messages a month</li>
                <li>Every feature except badge removal</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Create a chatbot
              </Link>
            </article>
            <article className="plan is-pro">
              <h2>Pro</h2>
              <p className="price">${pro.priceUsd}</p>
              <p className="plan-sub">A month, coming soon</p>
              <ul>
                <li>{pro.chatbots} chatbots on one account</li>
                <li>{pro.messages.toLocaleString("en-US")} messages a month, shared</li>
                <li>Hide the Powered by Welcly link</li>
              </ul>
              <Link className="btn-h" href="/#shop-url">
                Start with a draft
              </Link>
            </article>
            <article className="plan">
              <h2>Growth</h2>
              <p className="price">${growth.priceUsd}</p>
              <p className="plan-sub">A month, coming soon</p>
              <ul>
                <li>{growth.chatbots} chatbots on one account</li>
                <li>{growth.messages.toLocaleString("en-US")} messages a month, shared</li>
                <li>Hide badge + priority crawl &amp; API</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Start with a draft
              </Link>
            </article>
            <article className="plan">
              <h2>Scale</h2>
              <p className="price">${scale.priceUsd}</p>
              <p className="plan-sub">A month, coming soon</p>
              <ul>
                <li>{scale.chatbots} chatbots on one account</li>
                <li>{scale.messages.toLocaleString("en-US")} messages a month, shared</li>
                <li>Hide badge + high-volume webhooks</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Start with a draft
              </Link>
            </article>
          </div>
          <p className="band-note">
            Paid plans ($24–$199/mo) are coming soon. No payment is collected yet. Comparing tools?{" "}
            <Link className="text-link" href="/vs/chatbase">
              See Welcly vs Chatbase
            </Link>
            .
          </p>
        </section>

        <section className="band is-tight promise-band" aria-labelledby="promise-title">
          <h2 id="promise-title">If it makes something up, that month is free.</h2>
          <p>
            On any paid plan, if your chatbot tells a shopper something your pages don&apos;t say,
            send us the chat and we refund the month. Every answer is checked against your pages
            before it is shown, and each chatbot has a public{" "}
            <Link className="text-link" href="/a/northbank-coffee/checked">
              Checked page
            </Link>{" "}
            with its latest test.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="compare-title">
          <div className="band-head">
            <h2 id="compare-title">Compare the plans</h2>
          </div>
          <table className="ptable">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Feature</span>
                </th>
                <th scope="col">Free</th>
                <th scope="col">Pro</th>
                <th scope="col">Growth</th>
                <th scope="col">Scale</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, d, p, g, s]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>
                    <Cell v={d} />
                  </td>
                  <td>
                    <Cell v={p} />
                  </td>
                  <td>
                    <Cell v={g} />
                  </td>
                  <td>
                    <Cell v={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="band founding is-tight" aria-labelledby="founding-title">
          <div className="band-head">
            <h2 id="founding-title">Be one of the first five shops.</h2>
            <p>
              We&apos;re setting up the first shops by hand: we read your site with you, fix the
              answers it gets wrong, and put it live together. Free, like everything while paid
              plans aren&apos;t open. In return, tell us honestly what works and what doesn&apos;t.
            </p>
          </div>
          <FoundingForm />
        </section>

        <section className="band faq is-tight" aria-labelledby="pfaq-title">
          <div className="band-head">
            <h2 id="pfaq-title">Pricing questions</h2>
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

        <section className="closing" aria-labelledby="pclosing-title">
          <h2 id="pclosing-title">Paste your website. See it answer in a minute.</h2>
          <Link className="btn-h is-brass" href="/#shop-url">
            Create your chatbot
          </Link>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
