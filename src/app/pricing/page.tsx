import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  title: "One shop, one plan",
  description:
    "Welcly is planned at $24 a month for one shop, up to 1,000 messages, a website widget, a public link, and visitor emails.",
};
export default function Pricing() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="pricing-page wrap">
          <div className="pricing-intro">
            <p className="small muted">A little less on your plate.</p>
            <h1 data-hero>
              A good welcome.
              <br />A simple price.
            </h1>
            <p>
              One clerk for your shop.
              <br />
              All the everyday questions it can answer from your pages.
            </p>
            <div className="pricing-honesty">
              <span className="status-dot" />
              <p>
                Welcly is in early access. Create and try a draft without a
                card. Paid subscriptions are coming next.
              </p>
            </div>
          </div>
          <div className="pricing-plan">
            <div className="plan-heading">
              <span>Welcly for your shop</span>
              <span>Planned monthly price</span>
            </div>
            <p className="plan-price">
              $24<span>/ month</span>
            </p>
            <p className="muted small">One shop. A helping hand, every day.</p>
            <ul>
              {[
                "A clerk that answers from your website",
                "Up to 1,000 messages per calendar month",
                "A widget for your website",
                "Your own shareable clerk link",
                "Visitor email capture and a follow-up list",
                "Visit requests, when you turn them on",
                "Your greeting and clerk color",
                "Source links with every answer",
              ].map((item) => (
                <li key={item}>
                  <span aria-hidden="true">✓</span>
                  {item}
                </li>
              ))}
            </ul>
            <Link className="btn" href="/#shop-url">
              Create my clerk
              <Arrow />
            </Link>
            <p className="small muted">
              No payment is collected in early access.
            </p>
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
              "The clerk replies with evidence from the pages it has read. When it cannot find an answer, it says so and offers to take the visitor’s email.",
            ],
            [
              "Can it check orders or take payments?",
              "This first version answers website questions and collects emails. Live stock, order lookup, and checkout are outside this version.",
            ],
            [
              "What happens when the message allowance is used?",
              "The clerk stops accepting questions for the rest of that calendar month and directs visitors to contact the shop through its website. The allowance resets at the start of the next month.",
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
