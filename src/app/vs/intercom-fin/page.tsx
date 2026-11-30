import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/intercom-fin" },
  title: "Welcly vs Intercom Fin — Factual comparison for online shops",
  description:
    "A clear comparison of Welcly and Intercom Fin for ecommerce stores: flat $24/month pricing vs $0.99 per resolution + seat fees, 60-second setup, and server-verified source quotes.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Pricing model",
    "Flat monthly plan ($24/month coming soon; Draft free). No per-resolution fees.",
    "Per-resolution billing ($0.99 per Fin resolution) plus per-seat Intercom platform fees.",
  ],
  [
    "Cost at 500 resolved chats/month",
    "$24/month flat (up to 1,000 messages across 3 shops).",
    "~$495/month in Fin resolution fees alone, before agent seats.",
  ],
  [
    "Setup time",
    "Paste your URL — deep crawl, Shopify/WooCommerce catalog sync, and Trust report in under 60 seconds.",
    "Requires configuring Intercom workspace, Help Center articles, workflows, and Fin guidance.",
  ],
  [
    "Source verification",
    "Server checks every cited quote word-for-word against your store pages with expandable inline Source previews.",
    "Cites Help Center articles; no storefront-first product catalog crawler out of the box.",
  ],
  [
    "Storefront selling tools",
    "Product cards with prices, stock badges, comparisons, size advice, and in-page Shopify AJAX add-to-cart.",
    "Built primarily for SaaS and enterprise support workflows rather than storefront merchandising.",
  ],
  [
    "Enterprise support suite",
    "Focused shopping assistant + transcript email/WhatsApp handoff.",
    "Full omnichannel support suite (live agents, SLAs, phone, custom workflows, enterprise reporting).",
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
            Intercom Fin is built for large support organizations paying per seat and per
            resolution. Welcly is built for independent online shops that want grounded product
            and policy answers at a predictable flat monthly price.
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
            Competitor pricing reflects Intercom&apos;s public $0.99/resolution Fin pricing
            checked in November 2026 and may change.
          </p>
        </section>

        <section className="closing">
          <h2>Grade your store in 15 seconds</h2>
          <p>See your policy coverage and zero-hallucination Trust check with no signup required.</p>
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
