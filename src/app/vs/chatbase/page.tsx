import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/chatbase" },
  title: "Welcly vs Chatbase for online shops: a factual comparison for online shops",
  description:
    "A fair, factual comparison of Welcly and Chatbase for online stores: grounded answers with verbatim sources, flat 1:1 message pricing, branding removal included, and shop selling tools.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Starting paid price",
    "$24/month (coming soon, Draft free with no card)",
    "Plans start around $40/month (Hobby/Basic tiers up to $150/month; trial only)",
  ],
  [
    "How messages are counted",
    "1 visitor message = 1 message. No credit multipliers.",
    "Credit-based: 1 reply can consume 1 to 5+ credits depending on model and actions.",
  ],
  [
    "When you hit the monthly limit",
    "Never goes silent. It switches to search-only mode (verified quotes + email capture).",
    "Bot stops replying until you buy extra credit packs or upgrade.",
  ],
  [
    "Remove the Powered by branding",
    "Included in Pro ($24/month) at no extra charge.",
    "Paid add-on ($99/month on public pricing page).",
  ],
  [
    "Chatbots included",
    `${PLAN_LIMITS.draft.chatbots} on Draft (free), ${PLAN_LIMITS.pro.chatbots} shared on Pro`,
    "1 agent on entry paid plan; extra agents billed separately.",
  ],
  [
    "Grounding & source proof",
    "Server-verified verbatim citations, Trust report after crawl, and honest 'I don't know' handoff.",
    "General-purpose prompt and guardrails; no built-in server-side quote verification.",
  ],
  [
    "Built for online shops",
    "Product cards with prices, page awareness, size advisor, product comparison, Shopify add-to-cart, out-of-stock capture, and sales attribution.",
    "General chatbot builder; ecommerce actions require configuring custom Actions and extra credits.",
  ],
  [
    "Multi-channel (WhatsApp, Instagram, Slack)",
    "Website widget, iframe, public link, and optional WhatsApp handoff link.",
    "Native multi-channel integrations (WhatsApp, Instagram, Messenger, Slack, Zendesk).",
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
            Competitor details were checked on 20 November 2026 from Chatbase&apos;s public pricing
            and documentation pages and can change at any time.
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
                <li>Answers checked against your own pages with verbatim Source links</li>
                <li>An automatic Trust report before you install on your storefront</li>
                <li>Flat 1:1 message counts that switch to search-only mode instead of going silent</li>
                <li>Product cards, page awareness, size advice, comparisons, and add-to-cart built in</li>
                <li>Branding removal included in Pro with no $99/month add-on</li>
              </ul>
            </article>
            <article className="plan">
              <h2>Choose Chatbase if you want</h2>
              <ul>
                <li>Native Instagram, Messenger, Slack, and Zendesk/Salesforce helpdesk channels today</li>
                <li>Custom multi-step Actions connected to internal back-office APIs</li>
                <li>A general support bot across non-ecommerce enterprise tools</li>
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
