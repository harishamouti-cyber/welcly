import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/tidio" },
  title: "Welcly vs Tidio for online shops: a factual comparison",
  description:
    "A factual comparison of Welcly and Tidio (with Lyro AI) for online shops: prices, how usage is counted, add-ons, branding and live chat, checked on Tidio’s pricing page in December 2026.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Price",
    "Draft is free with no card. Pro is $24/month (coming soon) for 3 chatbots and 1,000 messages.",
    "Starter $33/month with 50 AI and human conversations; Growth from $63/month (both billed annually). A free plan with 50 human conversations; 7-day trial on paid plans.",
  ],
  [
    "How usage is counted",
    "1 visitor message = 1 message, across up to 3 chatbots on Pro.",
    "Conversations per month in tiers (50 to 1,000). With automatic upgrades on, at 95% of the limit the plan moves up to the next tier and its price.",
  ],
  [
    "When the allowance runs out",
    "The chatbot keeps answering with quotes from your pages (search-only mode) and still takes emails.",
    "Upgrade to a higher tier, automatically or by hand.",
  ],
  [
    "Extras",
    "Everything on this page is in the plan.",
    "Add-ons: Flows $24/month, Help Center $10/month, Voice $16/month, Inbox AI from $8/month.",
  ],
  [
    "Remove the Powered by branding",
    "Included in Pro.",
    "Add-on: $20/month.",
  ],
  [
    "Checking answers against your pages",
    "Every quote shown is checked word for word against your pages, numbers must appear on your pages, and it says it doesn’t know otherwise.",
    "Not described on the pricing page.",
  ],
  [
    "Setup",
    "Paste your website. First answers in about a minute; the rest of the site keeps being read in the background.",
    "Set up the chat, then add knowledge for Lyro AI and any Flows.",
  ],
  [
    "Talking to a person",
    "Live chat with you in the same window, phone notifications, and replies on WhatsApp and Instagram (with your own Meta app).",
    "Full live-chat inbox with up to 10 agent seats, ticketing, email, Messenger, Instagram and WhatsApp, desktop and mobile apps.",
  ],
  [
    "Websites per plan",
    `${PLAN_LIMITS.draft.chatbots} on Draft, ${PLAN_LIMITS.pro.chatbots} on Pro, ${PLAN_LIMITS.growth.chatbots} on Growth.`,
    "Each plan covers one project; multiple projects on Plus (from $300/month).",
  ],
];

export default function VsTidioPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Welcly vs Tidio</h1>
          <p>
            Tidio is a mature live-chat and helpdesk suite with Lyro AI built into its plans.
            Welcly is built for online shops that want one shopping assistant that answers only
            from their own pages, in one plan without add-ons.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="vs-tidio-table">
          <div className="band-head">
            <h2 id="vs-tidio-table">Side-by-side comparison</h2>
          </div>
          <table className="ptable vs-table">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Welcly</th>
                <th scope="col">Tidio</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map(([area, welcly, tidio]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td data-label="Welcly">{welcly}</td>
                  <td data-label="Tidio">{tidio}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="band-note">
            Tidio details were checked on 3 December 2026 on tidio.com/pricing and can change at any
            time. Check their page for current prices.
          </p>
        </section>

        <section className="closing">
          <h2>Test Welcly on your own store first</h2>
          <p>Grade your store for free, or build a Draft chatbot with no card required.</p>
          <div className="closing-actions">
            <Link className="btn" href="/grader">
              Grade my store free
            </Link>
            <Link className="btn secondary" href="/">
              Paste your URL
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
