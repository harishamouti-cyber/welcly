import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { AiCheckTool } from "@/components/ai-check-tool";

export const metadata: Metadata = {
  alternates: { canonical: "/ai-check" },
  title: "Can ChatGPT find your shop? Free check",
  description:
    "Paste your website to see whether ChatGPT, Google and other AI assistants can read your products, prices and policies, and what to fix. Free, no sign-up.",
};

export default function AiCheckPage() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Can ChatGPT find your shop?</h1>
          <p>
            More shoppers now ask ChatGPT, Google and other assistants what to
            buy. Paste your website to see if they can read your products,
            prices and policies, and what to fix. Free, and nothing is saved.
          </p>
        </section>
        <section className="band is-tight" aria-label="AI readiness check">
          <AiCheckTool />
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
