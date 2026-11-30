import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LiveDemo } from "@/components/live-demo";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
import { DEMO_NAME, DEMO_SLUG } from "@/lib/demo";
export const metadata: Metadata = {
  alternates: { canonical: "/example" },
  title: `Meet Mae at ${DEMO_NAME}`,
  description:
    "Try a real Welcly chatbot for a fictional coffee roaster and café. Ask about shipping to Canada, returns or opening hours and see its sources.",
};
export default function Example() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="simple-main wrap example-hero">
          <p className="small muted">A fictional business</p>
          <h1 data-hero>
            A café called
            <br />
            {DEMO_NAME}.
          </h1>
          <p>
            A fictional coffee roaster and café. Its chatbot knows only the
            public pages we wrote for it. Try shipping, returns, or opening
            hours.
          </p>
          <Link href={`/a/${DEMO_SLUG}`} className="text-link">
            Open Mae standalone
            <Arrow diagonal />
          </Link>
        </section>
        <LiveDemo hideFullLink />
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
              “Do you have the Kenya roast in stock?”
            </p>
            <p>
              Those details aren’t on the sample website. Mae should say
              it doesn’t know and offer to take an email.
            </p>
            <p>
              This is a sample business. Emails left here are saved for
              demonstration and are not sent to a real owner.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
