import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { emailConfigured } from "@/lib/email";
import { LiveDemo } from "@/components/live-demo";
import { MarketingMotion } from "@/components/marketing-motion";
import { AnswerPath } from "@/components/home/answer-path";

export const metadata: Metadata = {
  alternates: { canonical: "/how" },
  title: "How it works",
  description:
    "From your website to a chatbot that answers from your own pages, in four steps. Every answer points back to the page it came from.",
};

const STEPS = [
  {
    title: "Paste your website",
    body: "Type the address of a website you own or are allowed to use, and tick the box to confirm. No account needed yet.",
    detail: [
      "Only public pages on that one host",
      "Up to 220 pages, with timeouts",
      "Nothing behind a login",
    ],
  },
  {
    title: "Welcly reads your pages",
    body: "You watch the pages being read. The text is stored as it is, split into passages so each answer can point to its source.",
    detail: [
      "Shipping, hours, returns, prices, products",
      "Skip any paths you don’t want read",
      "Resync whenever your site changes",
    ],
  },
  {
    title: "Try it, then put it live",
    body: "Ask it anything in the preview. When you like it, add one script tag or an iframe to your site, or share the public link.",
    detail: [
      "It is called Mae unless you rename it",
      "Welcome message, tone, colour, languages",
      "Loads only on the domains you allow",
    ],
  },
  {
    title: "Leads and bookings come to you",
    body: "Claim the chatbot with an email link to keep it. Then every lead, booking and missed question waits in your Studio.",
    // The two email lines show only once Welcly can actually send email (EMAIL_FROM + a provider).
    detail: emailConfigured()
      ? ["An email for each lead", "Missed questions grouped by meaning", "A report every Monday"]
      : ["Every lead saved in your Studio", "Missed questions grouped by meaning", "Slack or Discord alerts, if you want them"],
  },
];

export default function How() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <div>
            <h1 data-hero>You already wrote the answers. Welcly puts them to work.</h1>
            <p>No conversation trees to draw and no handbook to write. Add a PDF or your own answers only if you want to.</p>
          </div>
        </section>

        <section className="band is-tight" aria-labelledby="steps-title">
          <h2 id="steps-title" className="sr-only">
            Four steps
          </h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="steps-n">{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
                <ul>
                  {s.detail.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section className="band is-ink" aria-labelledby="hpath-title">
          <div className="band-head">
            <h2 id="hpath-title">How an answer is made</h2>
            <p>The same four steps for every question. If step three finds nothing, it says so.</p>
          </div>
          <AnswerPath />
        </section>

        <section className="band is-tight how-demo" aria-labelledby="demo-title">
          <div className="band-head">
            <h2 id="demo-title">Try it on a sample business</h2>
            <p>A fictional shop with real pages. Ask it something, then open the source.</p>
          </div>
          <LiveDemo />
        </section>

        <section className="closing" aria-labelledby="hclosing-title">
          <h2 id="hclosing-title">Ready when your website is.</h2>
          <Link className="btn-h is-brass" href="/#shop-url">
            Create your chatbot
          </Link>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
