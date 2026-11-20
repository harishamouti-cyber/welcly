import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";

export const metadata: Metadata = {
  title: "Changelog",
  description: "What shipped in Welcly, the chatbot built from your website.",
  alternates: { canonical: "/changelog" },
};

const ENTRIES = [
  {
    date: "2026-11-19",
    title: "A new look, built around the counter",
    items: [
      "A new look: enamel blue, porcelain, ink and brass, with a bolder typeface.",
      "Homepage scene in 3D: the Welcly hub docks on a laptop, and the laptop becomes a live sample chatbot.",
      "Sample business is now Northbank Coffee.",
      "New logo, taken from the hub.",
      "Clearer Pricing and How it works pages, a dark theme for your dashboard, and deleting a chatbot from Settings.",
    ],
  },
  {
    date: "2026-11-18",
    title: "From one helper to many chatbots",
    items: [
      "Draft: 1 chatbot and 200 messages a month. Pro: 3 chatbots and 1,000 messages, shared.",
      "Per-chatbot name, welcome message, tone, colour, domains, lead capture, booking and languages.",
      "Embed with a script tag or an iframe.",
    ],
  },
  {
    date: "2026-11-10",
    title: "Meet Mae",
    items: [
      "Your chatbot has a name, Mae, and a voice to match your shop.",
      "A new create screen shows each page as Mae reads it.",
      "Clearer Studio and a simpler embed.",
    ],
  },
  {
    date: "2026-11-09",
    title: "Stays up to date, hands over to you",
    items: [
      "Resync reads your pages again, by hand or on a schedule.",
      "Every conversation is saved, and questions Mae couldn’t answer are grouped for you.",
      "Add your own answers, hand a chat to a person, and invite your team.",
      "Mae replies in the visitor’s language.",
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
          <Link href="/">Back to Welcly</Link>.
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
