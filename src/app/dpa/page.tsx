import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  alternates: { canonical: "/dpa" },
  title: "Data Processing Agreement (GDPR) — Welcly",
  description:
    "How Welcly processes shop visitor data under GDPR and UK GDPR: data minimization, retention controls, sub-processors, JSON export, and shopper erasure.",
};

export default function DpaPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Data Processing Agreement</h1>
          <p>
            Plain-language summary of how Welcly handles visitor and merchant data under EU GDPR
            and UK GDPR. Last updated November 2026.
          </p>
        </section>

        <section className="band is-tight" aria-label="DPA terms">
          <div className="prose-stack">
            <h2>1. Roles and scope</h2>
            <p>
              The online shop owner is the Data Controller for visitor questions and emails
              submitted through their embedded chatbot. Welcly acts as Data Processor solely to
              provide grounded chat answers, lead capture, and analytics requested by the shop.
            </p>

            <h2>2. Data minimization</h2>
            <p>
              Welcly does not place third-party advertising trackers or cookies on merchant
              storefronts. Chat answers use only the shop&apos;s own public website pages and
              owner-added knowledge. Visitor emails and notes are collected only when a visitor
              actively submits the lead or handoff form with explicit consent.
            </p>

            <h2>3. Retention, export, and erasure</h2>
            <ul>
              <li>
                <strong>Configurable retention:</strong> Shop owners can set automatic
                conversation deletion in Studio Settings (30, 90, or 365 days).
              </li>
              <li>
                <strong>Data portability:</strong> Shop owners can export all stored pages,
                conversations, knowledge, and leads as JSON at any time from Studio Settings.
              </li>
              <li>
                <strong>Right to erasure:</strong> Shop owners can erase all leads and
                conversation handoffs for a specific visitor email in one click from Studio
                Settings, or delete the entire chatbot and its data immediately.
              </li>
            </ul>

            <h2>4. Sub-processors</h2>
            <table className="ptable vs-table">
              <thead>
                <tr>
                  <th scope="col">Sub-processor</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">Data processed</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Vercel</th>
                  <td>Application hosting &amp; edge delivery</td>
                  <td>HTTP requests and embedded widget script delivery</td>
                </tr>
                <tr>
                  <th scope="row">Supabase (EU West)</th>
                  <td>Primary PostgreSQL database &amp; authentication</td>
                  <td>Shop pages, settings, encrypted tokens, chats, and leads</td>
                </tr>
                <tr>
                  <th scope="row">Model inference provider (TokenRouter / OpenRouter)</th>
                  <td>Natural-language reply generation from retrieved shop chunks</td>
                  <td>Shopper question and relevant public shop excerpts only (no credentials)</td>
                </tr>
              </tbody>
            </table>

            <h2>5. Security</h2>
            <p>
              Optional Shopify Admin tokens are encrypted at rest with AES-256-GCM before storage
              and never sent to browsers. Order status lookups require both the exact order number
              and matching confirmation email, and never expose addresses or payment details.
            </p>

            <p className="small muted">
              Questions or signed DPA requests: see our <Link href="/privacy">Privacy Policy</Link>{" "}
              or <Link href="/about">About</Link> page.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
