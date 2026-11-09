import { MarketingMotion } from "@/components/marketing-motion";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  title: "Terms",
  description:
    "The boundaries of Welcly’s early-access shop clerk: permitted websites, source-based answers, owner responsibilities, and pricing.",
};
export default function Terms() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="simple-main wrap">
        <h1>A few clear terms.</h1>
        <div className="prose">
          <p>
            Updated 9 November 2026. These are the terms for the current
            early-access preview.
          </p>
          <h2>Your website and your account</h2>
          <p>
            Only submit websites you own or have permission to use. Keep your
            email account secure, as sign-in links grant access to your shop
            counter. You remain responsible for the content of your website and
            how you handle visitor information.
          </p>
          <h2>What the clerk can do</h2>
          <p>
            Welcly answers using stored public website text and can collect a
            visitor’s email and note for follow-up. When the shop turns it on,
            it can also save a visit request with a preferred time. That request
            does not confirm a booking, hold a calendar, or take payment. It
            does not provide live inventory or access orders. Sources are
            snapshots and may become out of date. Review the preview before
            sharing the clerk and refresh your clerk when your website changes.
          </p>
          <h2>Use it responsibly</h2>
          <p>
            Do not use Welcly to publish unlawful content, impersonate someone,
            send spam, collect sensitive personal information, or probe private
            systems. Do not rely on the clerk for medical, legal, financial,
            emergency, or other professional advice. The shop must provide a way
            for visitors to reach a person.
          </p>
          <h2>Price and availability</h2>
          <p>
            The proposed plan is $24 per month for one shop and up to 1,000
            messages per calendar month. The preview does not collect payment or
            activate a paid subscription. Any future checkout must show its
            billing, cancellation, and refund terms before a charge. Rate limits
            and the monthly message allowance apply to protect the service.
          </p>
          <h2>Early access</h2>
          <p>
            The service may change and can be interrupted. Try the sample and
            preview your answers before relying on it for visitors. These
            starter terms need the operator’s legal details and appropriate
            local review before a paid public launch.
          </p>
          <h2>Your visitors’ information</h2>
          <p>
            Ask permission before contacting a visitor, use their email to
            answer their question, and honor requests for removal. Our{" "}
            <Link href="/privacy">privacy notice</Link> explains what this
            version stores.
          </p>
        </div>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
