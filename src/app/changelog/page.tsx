import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  title: "Changelog",
  description: "What shipped in Welcly — Mae, crawls, and the open counter.",
  alternates: { canonical: "/changelog" },
};

const ENTRIES = [
  {
    date: "2026-11-10",
    title: "Mae design overhaul",
    items: [
      "The helper is named Mae everywhere.",
      "Awwwards-aimed homepage: carousel, expanding shops, scroll story.",
      "Branded create flow with live reading steps.",
      "Dashboard and embed tightened around Mae.",
    ],
  },
  {
    date: "2026-11-09",
    title: "Competitor feature gap",
    items: [
      "Re-crawl / scheduled resync",
      "Conversation log, unanswered Q&A, extra knowledge",
      "Human handoff, widget controls, auto-language, team seats",
      "Billing scaffold for Lemon Squeezy / Polar",
    ],
  },
  {
    date: "2026-11-09",
    title: "Product cards",
    items: [
      "Grounded product and service cards from the last crawl",
      "Store-matched brand theme on the widget",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap changelog-page">
        <p className="small muted">Ship log</p>
        <h1>Changelog</h1>
        <p className="lede">
          Real releases only.{" "}
          <Link href="/">Back to the counter</Link>.
        </p>
        <ol className="changelog-list">
          {ENTRIES.map((e) => (
            <li key={e.date + e.title}>
              <p className="small muted">{e.date}</p>
              <h2>{e.title}</h2>
              <ul>
                {e.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
