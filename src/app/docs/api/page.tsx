import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { appUrl } from "@/lib/config";

export const metadata: Metadata = {
  alternates: { canonical: "/docs/api" },
  title: "API & Webhooks Reference — Welcly",
  description:
    "Developer reference for Welcly's server-to-server REST API (/api/v1/chat, /api/v1/leads, /api/v1/usage) and signed HMAC-SHA256 webhooks.",
};

export default function ApiDocsPage() {
  const base = appUrl;
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>API &amp; Webhooks</h1>
          <p>
            Connect Welcly to Slack, Zapier, Klaviyo, or your own storefront backend using
            per-chatbot Bearer API keys and HMAC-SHA256 signed webhooks.
          </p>
        </section>

        <section className="band is-tight" aria-label="API documentation">
          <div className="prose-stack">
            <h2>Authentication</h2>
            <p>
              Generate an API key in Studio Settings. Pass it in the <code>Authorization</code>{" "}
              header on every request. Keys are scoped to a single chatbot and shown once on
              creation.
            </p>
            <pre className="api-code">{`Authorization: Bearer wlc_your_api_key`}</pre>

            <h2>POST /api/v1/chat</h2>
            <p>
              Ask a question against the shop&apos;s stored pages using the same grounded citation
              rules as the storefront widget. Rate limit: 60 requests per minute per chatbot.
            </p>
            <pre className="api-code">{`curl -X POST ${base}/api/v1/chat \\
  -H "Authorization: Bearer wlc_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "message": "Do you ship to Canada?",
    "conversation_id": "optional-uuid-for-follow-ups",
    "lang": "en"
  }'`}</pre>

            <h2>GET /api/v1/leads</h2>
            <p>Returns visitor emails, handoff requests, and attached notes/transcripts.</p>
            <pre className="api-code">{`curl ${base}/api/v1/leads \\
  -H "Authorization: Bearer wlc_your_api_key"`}</pre>

            <h2>GET /api/v1/usage</h2>
            <p>Returns current calendar-month usage, monthly cap, and remaining messages.</p>
            <pre className="api-code">{`curl ${base}/api/v1/usage \\
  -H "Authorization: Bearer wlc_your_api_key"`}</pre>

            <h2>Signed Webhooks</h2>
            <p>
              Configure any public <code>https://</code> webhook URL in Studio Settings. Welcly
              signs every JSON body with HMAC-SHA256 using your webhook secret and sends the hex
              digest in the <code>X-Welcly-Signature</code> header.
            </p>
            <ul>
              <li>
                <code>lead.created</code> — fired when a shopper submits an email, visit, return
                request, or human handoff (includes <code>page_url</code> and recent{" "}
                <code>transcript</code>).
              </li>
              <li>
                <code>answer.created</code> — fired on grounded replies with confidence score.
              </li>
              <li>
                <code>answer.missed</code> — fired when the pages do not answer a question or
                search-only limit mode activates.
              </li>
            </ul>

            <p className="small muted">
              Need GDPR details? Read our <Link href="/dpa">Data Processing Agreement</Link>.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
