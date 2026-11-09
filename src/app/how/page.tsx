import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LiveDemo } from "@/components/live-demo";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
export const metadata: Metadata = {
  alternates: { canonical: "/how" },
  title: "How your clerk works",
  description:
    "From your shop website to a welcoming clerk in three simple steps. Every answer points back to your own pages.",
};
export default function How() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="simple-main wrap how-hero">
          <p className="small muted">You’ve already written the answers.</p>
          <h1 data-hero>
            Give them
            <br />a place to help.
          </h1>
          <p>
            Welcly turns your public website into a welcoming clerk.
            <br />
            No conversation trees. No new handbook to write.
          </p>
        </section>
        <section className="how-details wrap">
          {[
            [
              "Start with your website.",
              "Paste a website you own or are allowed to use. Welcly reads the page and a small set of linked pages, including shipping, contact, returns, opening hours, and FAQs.",
              "Only readable public text. Nothing behind a login.",
            ],
            [
              "Have a conversation.",
              "Your clerk is ready to try at your counter. Ask about shipping or opening hours. Open the source link to see where its answer came from.",
              "If a detail isn’t there, the clerk says so and offers to take an email, or a visit request if you turn that on. Add missing information to your website and create a fresh clerk.",
            ],
            [
              "Let visitors say hello.",
              "Put the small embed snippet on your website, or share the public link. Change your clerk’s greeting and color to make it feel at home.",
              "Claim your clerk with an email link. Visitor emails stay together at your counter.",
            ],
          ].map(([heading, p1, p2], i) => (
            <article key={heading}>
              <span className="step-number">{i + 1}</span>
              <div>
                <h2>{heading}</h2>
                <p>{p1}</p>
                <p>{p2}</p>
              </div>
            </article>
          ))}
        </section>
        <LiveDemo />
        <section className="closing-section wrap">
          <h2>Ready when you are.</h2>
          <Link className="btn" href="/#shop-url">
            Create my clerk
            <Arrow />
          </Link>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
