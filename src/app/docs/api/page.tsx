import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { ApiCodeBlock } from "@/components/api-code-block";
import { appUrl } from "@/lib/config";

export const metadata: Metadata = {
  alternates: { canonical: "/docs/api" },
  title: "API & Webhooks Reference — Welcly",
  description:
    "Developer reference for Welcly's server-to-server REST API (/api/v1/chat, /api/v1/leads, /api/v1/usage) and signed HMAC-SHA256 webhooks.",
};

const CHAT_RESPONSE = `{
  "content": "Delivery to Canada costs £12 and usually takes 7 to 10 working days.",
  "unknown": false,
  "confidence": 0.94,
  "conversation_id": "7f3b9a10-2d4c-4c8e-9b1a-8e6f12345678",
  "sources": [
    {
      "title": "Shipping & returns",
      "url": "https://northbank.example/shipping",
      "quote": "Delivery to Canada costs £12 and usually takes 7 to 10 working days."
    }
  ]
}`;

const LEADS_RESPONSE = `{
  "leads": [
    {
      "id": "b12c4e90-8a1f-4d2e-9c0b-1a2b3c4d5e6f",
      "email": "alex@example.com",
      "kind": "handoff",
      "note": "Asked about wholesale coffee pricing.",
      "created_at": "2026-11-30T10:15:00.000Z"
    }
  ]
}`;

const USAGE_RESPONSE = `{
  "plan": "draft",
  "period": "2026-11",
  "used": 14,
  "limit": 100,
  "remaining": 86
}`;

const WEBHOOK_VERIFY = `import crypto from "node:crypto";

const expected = crypto
  .createHmac("sha256", process.env.WELCLY_WEBHOOK_SECRET!)
  .update(rawBody)
  .digest("hex");

const valid = crypto.timingSafeEqual(
  Buffer.from(req.headers.get("x-welcly-signature") || ""),
  Buffer.from(expected),
);`;

export default function ApiDocsPage() {
  const base = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(appUrl)
    ? "https://welcly.vercel.app"
    : appUrl;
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
          <div className="prose-stack api-docs">
            <h2>Authentication</h2>
            <p>
              Generate an API key in Studio Settings. Pass it in the <code>Authorization</code>{" "}
              header on every request. Keys are scoped to a single chatbot and shown once on
              creation.
            </p>
            <ApiCodeBlock caption="Header" code={`Authorization: Bearer wlc_your_api_key`} />

            <h2>POST /api/v1/chat</h2>
            <p>
              Ask a question against the shop&apos;s stored pages using the same grounded citation
              rules as the storefront widget. Rate limit: 60 requests per minute per chatbot.
            </p>
            <ApiCodeBlock
              caption="Request (curl)"
              code={`curl -X POST ${base}/api/v1/chat \\
  -H "Authorization: Bearer wlc_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "message": "Do you ship to Canada?",
    "conversation_id": "optional-uuid-for-follow-ups",
    "lang": "en"
  }'`}
            />
            <ApiCodeBlock caption="200 OK (application/json)" code={CHAT_RESPONSE} />

            <h2>GET /api/v1/leads</h2>
            <p>Returns visitor emails, handoff requests, and attached notes or transcripts.</p>
            <ApiCodeBlock
              caption="Request (curl)"
              code={`curl ${base}/api/v1/leads \\
  -H "Authorization: Bearer wlc_your_api_key"`}
            />
            <ApiCodeBlock caption="200 OK (application/json)" code={LEADS_RESPONSE} />

            <h2>GET /api/v1/usage</h2>
            <p>Returns current calendar-month usage, monthly cap, and remaining messages.</p>
            <ApiCodeBlock
              caption="Request (curl)"
              code={`curl ${base}/api/v1/usage \\
  -H "Authorization: Bearer wlc_your_api_key"`}
            />
            <ApiCodeBlock caption="200 OK (application/json)" code={USAGE_RESPONSE} />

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
            <ApiCodeBlock caption="Verify signature (Node.js)" code={WEBHOOK_VERIFY} />

            <h2>Status &amp; error codes</h2>
            <table className="ptable api-status-table">
              <thead>
                <tr>
                  <th scope="col">Status</th>
                  <th scope="col">Meaning</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">
                    <code>200</code>
                  </th>
                  <td>Request succeeded and JSON body was returned.</td>
                </tr>
                <tr>
                  <th scope="row">
                    <code>400</code>
                  </th>
                  <td>Invalid JSON payload or missing required fields.</td>
                </tr>
                <tr>
                  <th scope="row">
                    <code>401</code>
                  </th>
                  <td>Missing, malformed, or revoked Bearer API key.</td>
                </tr>
                <tr>
                  <th scope="row">
                    <code>429</code>
                  </th>
                  <td>Rate limit exceeded (60 requests/min per chatbot). Retry after a short pause.</td>
                </tr>
              </tbody>
            </table>

            <p className="small muted">
              Need GDPR details? Read our{" "}
              <Link className="text-link" href="/dpa">
                Data Processing Agreement
              </Link>
              .
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
