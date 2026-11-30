import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  title: "Pricing",
  description: `Build a Welcly chatbot for your shop free. Pro is $24 a month (coming soon) for ${PLAN_LIMITS.pro.chatbots} chatbots, ${PLAN_LIMITS.pro.messages.toLocaleString("en-US")} flat 1:1 messages, and badge removal included.`,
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
  ["Do I need a Shopify store?", "No. Welcly works from the public pages of any website: a store, a practice, a studio, an agency, a venue. Shopify stores also get product cards, add-to-cart links, and optional order lookup."],
  ["What counts as a message?", "One visitor message counts as one message. No credits, no model multipliers, and no surprises. The allowance is shared across all chatbots on your account and resets each calendar month."],
  ["What happens when the allowance runs out?", "Your chatbot never goes silent. It switches to search-only mode (verified quotes directly from your pages, product cards, and email capture) and lets you know until the limit resets next month."],
  ["Is removing the Welcly badge extra?", "No. Removing “Powered by Welcly” is included in Pro at $24/month — no separate branding add-on."],
  ["When can I pay for Pro?", "Pro ($24/month) is coming soon. Start free with Draft now — no payment is collected yet."],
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
              <h2>Pro</h2>
              <p className="price">$24</p>
              <p className="plan-sub">A month, coming soon</p>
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
          <p className="band-note">
            Pro ($24/mo) is coming soon — no payment is collected yet. Comparing tools?{" "}
            <Link className="text-link" href="/vs/chatbase">
              See Welcly vs Chatbase
            </Link>
            .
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
