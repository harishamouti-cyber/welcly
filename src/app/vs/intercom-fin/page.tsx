import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/intercom-fin" },
  title: "Welcly vs Intercom Fin for online shops: a factual comparison",
  description:
    "A factual comparison of Welcly and Intercom Fin for online shops: price per outcome vs a monthly plan, a 500-chat example, setup, channels and shop features, checked on Intercom’s pricing pages in December 2026.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Price",
    "The Free plan needs no card. Pro is $24/month (coming soon) for 3 chatbots and 1,000 messages; Growth $79/month for 5,000.",
    "Fin AI Agent: $0.99 per outcome. With Intercom’s helpdesk, seats from $19 to $132 a month each (billed annually). On another helpdesk: no seat cost, $49/month minimum including 50 outcomes.",
  ],
  [
    "Example: 500 chats a month",
    "Up to 1,000 visitor messages (2 per chat) fit Pro at $24/month. Longer chats fit Growth at $79/month.",
    "$495 if all 500 count as outcomes (500 × $0.99). Chats Fin can’t answer or hands to a person are not charged.",
  ],
  [
    "Setup",
    "Paste your website. First answers in about a minute; the rest of the site keeps being read in the background.",
    "Fin learns from your support content, inside Intercom or on a helpdesk such as Salesforce, Zendesk or Freshdesk.",
  ],
  [
    "Checking answers against your pages",
    "Every quote shown is checked word for word against your pages, numbers must appear on your pages, and it says it doesn’t know otherwise.",
    "Not described on the pricing pages.",
  ],
  [
    "Shop features",
    "Product cards with price, stock and add-to-cart, comparisons, size advice from your size chart, order status (Shopify and WooCommerce).",
    "A product catalog or shop features are not described on the pricing pages.",
  ],
  [
    "Channels and team",
    "Website chat, WhatsApp and Instagram (with your own Meta app), live chat with you in the same window.",
    "A full support platform: chat, email, phone (Fin Voice $1.99 per outcome), WhatsApp and SMS charged per message, team seats.",
  ],
];
export default function VsIntercomFinPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Welcly vs Intercom Fin</h1>
          <p>
            Intercom Fin is an AI agent for support teams, charged per outcome. Welcly is built for
            independent online shops that want product and policy answers from their own pages at
            one monthly price.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="vs-fin-table">
          <div className="band-head">
            <h2 id="vs-fin-table">Side-by-side comparison</h2>
          </div>
          <table className="ptable vs-table">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Welcly</th>
                <th scope="col">Intercom Fin</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map(([area, welcly, fin]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td data-label="Welcly">{welcly}</td>
                  <td data-label="Intercom Fin">{fin}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="band-note">
            Intercom details were checked on 3 December 2026 on intercom.com/pricing and
            fin.ai/pricing and can change at any time. Check their pages for current prices.
          </p>
        </section>

        <section className="closing">
          <h2>Grade your store for free</h2>
          <p>See which common customer questions your website answers. No signup needed.</p>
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
