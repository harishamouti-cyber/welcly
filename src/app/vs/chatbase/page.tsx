import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/chatbase" },
  title: "Welcly vs Chatbase for online shops: a factual comparison",
  description:
    "A factual comparison of Welcly and Chatbase for online shops: prices, how messages are counted, branding, channels and shop features, checked on Chatbase’s pricing page in December 2026.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Price",
    "Draft is free with no card. Pro is $24/month (coming soon) for 3 chatbots and 1,000 messages.",
    "Hobby $40/month, Basic $150/month, Business $500/month ($32, $120 and $400 a month billed yearly). 7-day trial; no free plan is listed.",
  ],
  [
    "How messages are counted",
    "1 visitor message = 1 message, whatever model answers it.",
    "Message credits. Each reply costs credits depending on the AI model, and more when Actions run (their example: 2 times the credits).",
  ],
  [
    "When the monthly allowance runs out",
    "The chatbot keeps answering with quotes from your pages (search-only mode) and still takes emails.",
    "Buy more credits (auto-recharge, $40 per 1,000) or upgrade. What the agent does at zero credits is not stated on the pricing page.",
  ],
  [
    "Remove the Powered by branding",
    "Included in Pro.",
    "Add-on: $99/month.",
  ],
  [
    "Chatbots included",
    `${PLAN_LIMITS.draft.chatbots} on Draft, ${PLAN_LIMITS.pro.chatbots} on Pro, ${PLAN_LIMITS.growth.chatbots} on Growth.`,
    "1 agent on Hobby, Basic and Business; extra agents $25/month each.",
  ],
  [
    "Checking answers against your pages",
    "Every quote shown is checked word for word against your pages, numbers must appear on your pages, and it says it doesn’t know otherwise. A Trust report runs after the first read.",
    "Not described on the pricing page.",
  ],
  [
    "Shop features",
    "Product cards with price, stock and add-to-cart (Shopify and WooCommerce), size advice from your size chart, product comparison, order status (Shopify and WooCommerce), sales after chatting (Shopify).",
    "Shopify integration listed on every plan; custom AI Actions (5 to 12 per agent).",
  ],
  [
    "Channels",
    "Website bubble, inline chat, public link, WhatsApp and Instagram (with your own Meta app), live chat with you in the same window.",
    "WhatsApp, Messenger, Instagram, Slack and more on every plan; Zendesk, Salesforce and other helpdesks from Basic.",
  ],
];

export default function VsChatbasePage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Welcly vs Chatbase</h1>
          <p>
            Chatbase is a strong general-purpose chatbot platform with broad helpdesk and
            multi-channel integrations. Welcly is built specifically for online shops that want
            verified answers, simple pricing, and selling tools out of the box.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="vs-table-title">
          <div className="band-head">
            <h2 id="vs-table-title">Side-by-side comparison</h2>
          </div>
          <table className="ptable vs-table">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Welcly</th>
                <th scope="col">Chatbase</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map(([area, welcly, chatbase]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td data-label="Welcly">{welcly}</td>
                  <td data-label="Chatbase">{chatbase}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="band-note">
            Chatbase details were checked on 3 December 2026 on chatbase.co/pricing and can change at
            any time. Check their page for current prices.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="vs-pick-title">
          <div className="band-head">
            <h2 id="vs-pick-title">Which one fits your business?</h2>
          </div>
          <div className="plans">
            <article className="plan">
              <h2>Choose Welcly if you want</h2>
              <ul>
                <li>Answers checked against your own pages, with the source shown</li>
                <li>A free plan to try it on your real store</li>
                <li>One message counted as one message, and no silence when the allowance runs out</li>
                <li>Product cards, size advice, comparisons, order status and add-to-cart built in</li>
                <li>Branding removal included in Pro instead of a $99/month add-on</li>
              </ul>
            </article>
            <article className="plan">
              <h2>Choose Chatbase if you want</h2>
              <ul>
                <li>Messenger, Slack and helpdesk integrations such as Zendesk and Salesforce</li>
                <li>Custom AI Actions connected to your own systems</li>
                <li>A general support agent for a business that is not a shop</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="closing" aria-labelledby="vs-close-title">
          <h2 id="vs-close-title">Paste your store URL and inspect the Trust report in a minute.</h2>
          <Link className="btn-h is-brass" href="/#shop-url">
            Try Welcly free
          </Link>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
