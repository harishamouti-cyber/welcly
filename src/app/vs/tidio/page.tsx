import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { PLAN_LIMITS } from "@/lib/plans";

export const metadata: Metadata = {
  alternates: { canonical: "/vs/tidio" },
  title: "Welcly vs Tidio — Factual comparison for online shops",
  description:
    "A clear comparison of Welcly and Tidio (including Lyro AI) for online stores: flat 1:1 message pricing, server-verified source citations, automatic Trust checks, and built-in selling tools.",
};

const COMPARE_ROWS: Array<[string, string, string]> = [
  [
    "Pricing structure",
    "One flat plan ($24/month coming soon; Draft free forever with no card).",
    "Separate subscriptions for Customer Service, Flows, and Lyro AI conversations.",
  ],
  [
    "How usage is counted",
    "1 visitor message = 1 message across up to 3 shops. Never goes silent at limit.",
    "Lyro bills by AI conversation tiers; extra conversation packs or upgrades required when capped.",
  ],
  [
    "Grounded source verification",
    "Server checks every cited quote word-for-word against your pages and shows expandable Source previews.",
    "Lyro answers from uploaded FAQs/URLs without server-verified inline quote highlighting.",
  ],
  [
    "Branding removal",
    "Included in Pro ($24/month) with no add-on.",
    "Requires higher-tier plans or paid branding add-on.",
  ],
  [
    "Setup speed",
    "Paste your URL — deep sitemap + Shopify catalog crawl and Trust report in under 60 seconds.",
    "Full helpdesk workspace setup with manual flows, rules, and Lyro knowledge configuration.",
  ],
  [
    "Live chat agents & shared inbox",
    "Email, phone, and WhatsApp handoff with full conversation transcript attached.",
    "Full multi-seat live chat, ticketing, Instagram/Messenger inbox, and desktop apps.",
  ],
  [
    "Chatbots included",
    `${PLAN_LIMITS.draft.chatbots} on Draft (free), ${PLAN_LIMITS.pro.chatbots} shared on Pro.`,
    "1 project per subscription; multi-store setups billed separately.",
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
            Tidio is a mature live-chat and helpdesk suite with Lyro AI as a separate add-on.
            Welcly is built for online shops that want one honest, source-verified shopping
            assistant without juggling three separate add-on bills.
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
            Competitor details reflect Tidio&apos;s public pricing structure checked in November
            2026 and may change.
          </p>
        </section>

        <section className="closing">
          <h2>Test Welcly on your own store first</h2>
          <p>Run a free Store Trust Grade or build a live Draft chatbot with no card required.</p>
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
