import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/gorgias" },
  title: "Welcly vs Gorgias for online shops: a factual comparison",
  description:
    "A clear comparison of Welcly and Gorgias for ecommerce stores: transparent flat pricing vs per-ticket and per-resolution AI billing, instant setup, and strict source grounding.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Pricing model",
    "Flat monthly plan ($24/month coming soon; Draft free). No per-resolution fees.",
    "Monthly ticket tiers plus per-resolution AI Agent fees on top of base helpdesk plans.",
  ],
  [
    "When traffic spikes",
    "Never charges surprise overage fees; switches to search-only mode at monthly cap.",
    "Overage ticket packs and AI resolution charges scale directly with holiday volume.",
  ],
  [
    "Source verification",
    "Every answer verified word-for-word against stored shop pages with expandable quotes and a Trust report.",
    "Uses help-center articles and macros without customer-facing verbatim source verification.",
  ],
  [
    "Product selling tools",
    "In-chat product cards, side-by-side comparisons, size advice, page awareness, and Shopify AJAX add-to-cart.",
    "Focused primarily on post-purchase support tickets, refunds, and order management macros.",
  ],
  [
    "Order lookup",
    "Read-only Shopify order status & tracking check verified by order number + email.",
    "Deep two-way Shopify actions (edit orders, issue refunds, cancel orders from agent desk).",
  ],
  [
    "Team size fit",
    "Solo founders and small-to-midsize shops that want answers live in 60 seconds.",
    "Larger ecommerce support teams running multi-agent email, voice, SMS, and social queues.",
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
            Gorgias is a full ecommerce helpdesk built for multi-agent support teams managing
            high ticket volume. Welcly is a fast, source-verified shopping assistant that
            answers pre-sale and policy questions in 60 seconds without per-resolution billing.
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
            Competitor details reflect Gorgias&apos;s public pricing model checked in November
            2026 and may change.
          </p>
        </section>

        <section className="closing">
          <h2>See how Welcly grades your storefront</h2>
          <p>Check your policy coverage and zero-hallucination Trust score in seconds.</p>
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
