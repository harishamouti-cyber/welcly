import { MarketingMotion } from "@/components/marketing-motion";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy",
  description:
    "What Welcly reads, what it saves, and how shop owners and visitors can ask about their data.",
};
export default function Privacy() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="simple-main wrap">
        <h1>Privacy, plainly.</h1>
        <div className="prose">
          <p>
            Updated 9 November 2026. This notice describes the current
            early-access product.
          </p>
          <h2>What we read</h2>
          <p>
            When an owner creates a clerk, Welcly reads the public website page
            they provide and a limited set of linked pages on the same host. We
            save readable text, page titles, source URLs, and the time they were
            fetched. We do not read pages behind a login.
          </p>
          <h2>What we save</h2>
          <p>
            We save the shop’s settings, owner account email, chat questions and
            replies, and visitor emails, notes, and preferred visit times
            submitted with permission to be contacted. A visitor can use the
            chat without leaving an email. Please do not enter passwords,
            payment details, medical details, or other sensitive information.
          </p>
          <h2>Who receives it</h2>
          <p>
            The shop owner can view visitor emails and notes for their own shop.
            When email delivery is enabled, we also send the owner an email
            notification. Chat questions and relevant page excerpts may be sent
            to OpenRouter and its selected model provider to select evidence for
            an answer. Supabase hosts production accounts and data; Resend
            delivers notifications when configured. Their own privacy terms
            apply to their processing.
          </p>
          <h2>Cookies and request limits</h2>
          <p>
            Welcly uses essential cookies to sign owners in and keep access to
            an unclaimed draft for up to seven days. We hash request IP
            addresses for short-lived rate limiting. This version does not
            install advertising trackers or marketing analytics. The embedded
            clerk runs in a separate frame on the Welcly origin.
          </p>
          <h2>Keeping and removing data</h2>
          <p>
            Shop data remains stored until the operator removes it. The local
            preview keeps data on the computer running it. This version does not
            yet include automatic deletion or a self-service deletion screen. To
            remove a visitor email, contact the shop through its website and
            identify the email and approximate date of the conversation.
          </p>
          <h2>Contact</h2>
          {process.env.SUPPORT_EMAIL ? (
            <p>
              For owner-account or service data requests, email{" "}
              <a href={`mailto:${process.env.SUPPORT_EMAIL}`}>
                {process.env.SUPPORT_EMAIL}
              </a>
              .
            </p>
          ) : (
            <p>
              This preview has no public support address yet. Ask the person
              running it about account-data requests. The operator’s legal name,
              support address, and retention policy must be added before public
              sign-ups open.
            </p>
          )}
        </div>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
