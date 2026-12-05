import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/shopify-inbox" },
  title: "Welcly vs Shopify Inbox: a factual comparison",
  description:
    "Shopify Inbox is free and built into Shopify. Welcly works on any website and checks every answer against the shop’s own pages. A side-by-side comparison, checked on the Shopify App Store in December 2026.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Price",
    `Free plan with ${PLAN_LIMITS.draft.messages} messages a month, no card. Pro is $${PLAN_LIMITS.pro.priceUsd}/month (coming soon).`,
    "Free on the Shopify App Store.",
  ],
  [
    "Which websites",
    "Any website: Shopify, WooCommerce, Wix, Squarespace, Webflow, or a site you built yourself. Shops, salons, cafés, clinics and studios.",
    "Shopify stores only.",
  ],
  [
    "Where answers come from",
    "Only the public pages of your site, your product catalog and answers you add. Nothing from general knowledge.",
    "Your catalog, policies and store content, plus the shopper’s Shop account history when they sign in with Shop.",
  ],
  [
    "Checking answers",
    "Every quote shown is checked word for word against your pages, and prices must appear on your pages. If no page answers, it says so and takes the shopper’s email.",
    "Not described on the App Store listing.",
  ],
  [
    "Proof for shoppers",
    "A public Checked page for each chatbot: the latest test, with questions answered from your pages and questions it correctly didn’t know.",
    "Not described on the App Store listing.",
  ],
  [
    "When your website changes",
    "After every re-read, the most-asked answers are compared with the last read and any change is shown to you, before and after. Pages that disagree with each other are flagged.",
    "Learns from store content automatically.",
  ],
  [
    "Talking to a person",
    "Live chat in the same window, phone notifications, and replies on WhatsApp and Instagram.",
    "Hand off to staff from the chat, with a button to reach a person.",
  ],
  [
    "Orders and personal history",
    "Optional Shopify and WooCommerce order lookup.",
    "Deep Shopify integration, including Shop sign-in for personalised answers.",
  ],
];

export default function VsShopifyInboxPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Welcly vs Shopify Inbox</h1>
          <p>
            Shopify Inbox is free and built into Shopify, with deep access to
            your store. If you run on Shopify and want a free assistant, it is a
            sensible place to start. Welcly is for businesses that want every
            answer checked against their own pages, with proof, on any website.
          </p>
        </section>

        <section className="band is-tight" aria-labelledby="vs-inbox-table">
          <div className="band-head">
            <h2 id="vs-inbox-table">Side-by-side comparison</h2>
          </div>
          <table className="ptable vs-table">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Welcly</th>
                <th scope="col">Shopify Inbox</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map(([area, welcly, inbox]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td data-label="Welcly">{welcly}</td>
                  <td data-label="Shopify Inbox">{inbox}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="band-note">
            Shopify Inbox details were checked on 5 December 2026 on its Shopify
            App Store listing and can change at any time. Check the listing for
            current details.
          </p>
        </section>

        <section className="closing">
          <h2>Not on Shopify? Or want proof behind every answer?</h2>
          <p>
            Paste your website and see your chatbot answer from your own pages
            in about a minute.
          </p>
          <div className="closing-actions">
            <Link className="btn" href="/#shop-url">
              Paste your URL
            </Link>
            <Link className="btn secondary" href="/ai-check">
              Can ChatGPT find your shop?
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
