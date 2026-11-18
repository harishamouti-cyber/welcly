import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  title: "Draft and Pro",
  description:
    "Build a chatbot for your shop free. Pro is planned at $24 a month for 3 chatbots, 1,000 messages, the widget, bookings, and leads.",
};
export default function Pricing() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="pricing-page wrap">
          <div className="pricing-intro">
            <p className="ed-kicker"><span>02</span> Allowances</p>
            <h1 data-hero>
              Your chatbots.
              <br />
              <em>Two allowances.</em>
            </h1>
            <p>
              Draft is free to try. Pro is the planned price for a shop that
              is ready to leave Mae on the site.
            </p>
            <div className="pricing-honesty">
              <span className="status-dot" />
              <p>
                Welcly is in early access. Create and try a draft without a
                card. Paid subscriptions are coming next.
              </p>
            </div>
          </div>
          <div className="pricing-plans">
            <div className="pricing-plan">
              <div className="plan-heading">
                <span>Draft</span>
                <span>While you try Mae</span>
              </div>
              <p className="plan-price">
                $0<span></span>
              </p>
              <ul>
                {[
                  "1 chatbot",
                  "200 messages a month",
                  "Answers from your public pages",
                  "Booking slots, leads, and missed questions",
                  "Widget and public link",
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <Link className="btn secondary" href="/#shop-url">
                Create chatbot
                <Arrow />
              </Link>
            </div>
            <div className="pricing-plan">
              <div className="plan-heading">
                <span>Pro</span>
                <span>Planned monthly price</span>
              </div>
              <p className="plan-price">
                $24<span>/ month</span>
              </p>
              <ul>
                {[
                  "Up to 3 chatbots, one per site or location",
                  "1,000 messages a month across your chatbots",
                  "Weekly resync and on-demand Resync",
                  "Booking email and the Monday report",
                  "Source links with every answer",
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <Link className="btn" href="/#shop-url">
                Create chatbot
                <Arrow />
              </Link>
              <p className="small muted">No payment is collected in early access.</p>
            </div>
          </div>
        </section>
        <section className="pricing-questions wrap">
          <h2>A few things you might wonder.</h2>
          {[
            [
              "Do I need a Shopify store?",
              "No. Welcly works from public website pages. It can help shops, salons, studios, or any business with useful information on its website.",
            ],
            [
              "Will it make up an answer?",
              "Mae replies with evidence from the pages it has read. When it cannot find an answer, it says so and offers to take the visitor’s email.",
            ],
            [
              "Can it check orders or take payments?",
              "This first version answers website questions and collects emails. Live stock, order lookup, and checkout are outside this version.",
            ],
            [
              "What happens when the message allowance is used?",
              "Mae stops accepting questions for the rest of that calendar month and directs visitors to contact the shop through its website. The allowance resets at the start of the next month.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
