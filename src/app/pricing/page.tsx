import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";
import { Hub3D } from "@/components/three/hub-3d";

export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  title: "Pricing",
  description: `Build a chatbot for your business free. Pro is planned at $24 a month for ${PLAN_LIMITS.pro.chatbots} chatbots and ${PLAN_LIMITS.pro.messages.toLocaleString("en-US")} messages.`,
};

const draft = PLAN_LIMITS.draft;
const pro = PLAN_LIMITS.pro;

/** Feature rows: [label, draft, pro]. true = included, string = the amount. */
const ROWS: [string, boolean | string, boolean | string][] = [
  ["Chatbots on the account", String(draft.chatbots), String(pro.chatbots)],
  ["Messages a month, shared across chatbots", String(draft.messages), pro.messages.toLocaleString("en-US")],
  ["Answers only from your public pages, with the source", true, true],
  ["“I don’t know” and an email offer when a page is silent", true, true],
  ["Lead capture", true, true],
  ["Booking in your open slots", true, true],
  ["Product cards with prices", true, true],
  ["Missed questions, grouped", true, true],
  ["Name, welcome, tone, colour and languages per chatbot", true, true],
  ["Script tag, iframe and public link", true, true],
  ["Resync on demand, or daily or weekly", true, true],
  ["The Monday report email", true, true],
  ["Lead and booking emails", true, true],
  ["Team members, CSV export, API and webhooks", true, true],
  ["Hide “Powered by Welcly”", false, true],
];

const FAQ = [
  ["Is there a free plan?", `Yes. Draft is free while you try it: ${draft.chatbots} chatbot and ${draft.messages} messages a month. No card.`],
  ["Do I need a Shopify store?", "No. Welcly works from the public pages of any website: a store, a practice, a studio, an agency, a venue."],
  ["What counts as a message?", "One visitor question answered by your chatbot. The allowance is shared across all chatbots on your account and resets at the start of each calendar month."],
  ["What happens when the allowance runs out?", "The chatbot stops taking questions until the next month and points visitors to your website to get in touch."],
  ["Can it check orders or take payments?", "No. It answers questions your pages answer, takes leads and books visits. Live stock, order lookup and checkout are not part of Welcly."],
  ["When can I pay for Pro?", "Welcly is in early access. Paid plans open next; $24 a month is the planned price."],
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
          <h1 data-hero>Start free. Upgrade when it earns its place.</h1>
          <p>Two plans, one price list, no seat fees. Draft needs no card.</p>
        </section>

        <section className="band is-tight" aria-label="Plans">
          <div className="plans">
            <article className="plan">
              <Hub3D className="plan-hub" />
              <h2>Draft</h2>
              <p className="price">$0</p>
              <p className="plan-sub">While you try it</p>
              <ul>
                <li>{draft.chatbots} chatbot</li>
                <li>{draft.messages} messages a month</li>
                <li>Every feature but the badge</li>
              </ul>
              <Link className="btn-h secondary" href="/#shop-url">
                Create a chatbot
              </Link>
            </article>
            <article className="plan is-pro">
              <Hub3D className="plan-hub" layout="trio" dark />
              <h2>Pro</h2>
              <p className="price">$24</p>
              <p className="plan-sub">A month, planned price</p>
              <ul>
                <li>{pro.chatbots} chatbots on one account</li>
                <li>{pro.messages.toLocaleString("en-US")} messages a month, shared</li>
                <li>Hide “Powered by Welcly”</li>
              </ul>
              <Link className="btn-h" href="/#shop-url">
                Start with a draft
              </Link>
            </article>
          </div>
          <p className="band-note">Welcly is in early access. No payment is collected yet.</p>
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
                <th scope="col">Draft</th>
                <th scope="col">Pro</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, d, p]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>
                    <Cell v={d} />
                  </td>
                  <td>
                    <Cell v={p} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
