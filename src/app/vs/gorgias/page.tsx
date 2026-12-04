import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/gorgias" },
  title: "Welcly vs Gorgias for online shops: a factual comparison",
  description:
    "A factual comparison of Welcly and Gorgias for online shops: prices, AI billing, overage, channels and order status, checked on Gorgias’s pricing page in December 2026.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Price",
    "The Free plan needs no card. Pro is $24/month (coming soon) for 3 chatbots and 1,000 messages.",
    "Helpdesk plans priced by tickets a month, from $10/month for 50 tickets. AI Agent is charged per automated interaction: $1.00 on monthly contracts, $0.90 on annual.",
  ],
  [
    "When volume goes up",
    "No overage charges: at the monthly cap the chatbot keeps answering with quotes from your pages (search-only mode).",
    "Extra tickets cost $0.36 to $0.40 each, and AI interactions above the plan’s allowance $1.50 each.",
  ],
  [
    "Checking answers against your pages",
    "Every quote shown is checked word for word against your pages, numbers must appear on your pages, and it says it doesn’t know otherwise.",
    "Not described on the pricing page.",
  ],
  [
    "Before the sale",
    "Product cards with price, stock and add-to-cart, side-by-side comparisons, size advice from your size chart, and help offered before visitors leave.",
    "A helpdesk built around support conversations; AI Agent automates returns, order tracking and more.",
  ],
  [
    "Order status",
    "Read-only: the customer gives the order number and email (Shopify and WooCommerce).",
    "Order management inside the helpdesk.",
  ],
  [
    "Channels",
    "Website chat, WhatsApp and Instagram (with your own Meta app), live chat with you in the same window.",
    "Email, live chat, SMS, voice, social and contact form; voice and SMS are add-ons.",
  ],
  [
    "Best fit",
    "Solo owners and small shops that want answers on their site within minutes.",
    "Support teams handling a large volume of tickets across many channels.",
  ],
];

export default function VsGorgiasPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Welcly vs Gorgias</h1>
          <p>
            Gorgias is a full ecommerce helpdesk for support teams handling many tickets. Welcly is
            a shopping assistant that answers questions before and after the sale only from your own
            pages, with one monthly price and no charge per answer.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="vs-gorgias-table">
          <div className="band-head">
            <h2 id="vs-gorgias-table">Side-by-side comparison</h2>
          </div>
          <table className="ptable vs-table">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Welcly</th>
                <th scope="col">Gorgias</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map(([area, welcly, gorgias]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td data-label="Welcly">{welcly}</td>
                  <td data-label="Gorgias">{gorgias}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="band-note">
            Gorgias details were checked on 3 December 2026 on gorgias.com/pricing and can change at
            any time. Check their page for current prices.
          </p>
        </section>

        <section className="closing">
          <h2>See how Welcly grades your storefront</h2>
          <p>See which common customer questions your website answers, for free.</p>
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
