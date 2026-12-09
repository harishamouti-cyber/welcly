import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { GraderTool } from "@/components/grader-tool";

export const metadata: Metadata = {
  alternates: { canonical: "/grader" },
  title: "Free store chatbot trust grader",
  description:
    "Paste your online shop URL to check how well a grounded chatbot reads your policies and product catalog, and see which common customer questions your pages answer.",
};

export default function GraderPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Store chatbot trust grader</h1>
          <p>
            Paste your online shop URL. Welcly checks your public pages, policies, and product
            catalog, then runs an automated grounding test with zero made-up answers.
          </p>
        </section>
        <section className="band is-tight" aria-label="Store grader">
          <GraderTool />
        </section>
      </main>
      <SiteFooter compact />
      <MarketingMotion />
    </div>
  );
}
