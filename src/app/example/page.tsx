import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LiveDemo } from "@/components/live-demo";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
export const metadata: Metadata = {
  alternates: { canonical: "/example" },
  title: "Meet The Stillroom’s clerk",
  description:
    "Try a real Welcly clerk for a fictional homeware shop. Ask about Canadian shipping, returns, or opening hours and see its sources.",
};
export default function Example() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="simple-main wrap example-hero">
          <p className="small muted">Pull up to the counter.</p>
          <h1 data-hero>
            A shop called
            <br />
            The Stillroom.
          </h1>
          <p>
            A fictional shop for ceramics and everyday objects. Its clerk knows
            the
            <br />
            public pages we wrote for it. Try shipping, returns, or opening
            hours.
          </p>
          <Link href="/a/the-stillroom" className="text-link">
            Open the standalone clerk
            <Arrow diagonal />
          </Link>
        </section>
        <LiveDemo />
        <section className="example-notes wrap">
          <h2>
            Try a question
            <br />
            it shouldn’t guess.
          </h2>
          <div>
            <p>
              “Where is my order?”
              <br />
              “Do you have the blue vase in stock?”
            </p>
            <p>
              Those details aren’t on the sample website. The clerk should say
              it doesn’t know and offer to take an email.
            </p>
            <p>
              This is a sample shop. Emails left here are saved for
              demonstration and are not sent to a real shop owner.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
