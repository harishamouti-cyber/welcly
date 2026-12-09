import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { getLeads } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
import { CopyBox } from "@/components/copy-box";
import { CopyText } from "@/components/copy-text";
import { EnvelopeSimpleOpen } from "@phosphor-icons/react/dist/ssr";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Leads",
  robots: { index: false, follow: false },
};
export default async function Leads({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params,
    shop = await ownedShop(slug),
    leads = await getLeads(shop.id);
  return (
    <DashboardShell shop={shop} active="/leads">
      <div className="dashboard-heading">
        <h1>Leads</h1>
        <p>
          Visitors who left an email or phone: after a missed answer, a
          booking, or when the shop was closed.
        </p>
        {leads.length ? (
          <p>
            <a className="btn secondary" href={`/api/shops/${slug}/leads/export`}>
              Download CSV
            </a>
          </p>
        ) : null}
      </div>
      {leads.length ? (
        <div className="leads-list">
          {leads.map((lead) => (
            <article key={lead.id}>
              <div>
                <div className="lead-who">
                  <a href={`mailto:${lead.email}`} className="lead-address">
                    {lead.email}
                  </a>
                  <CopyText text={lead.email} label={`Copy ${lead.email}`} />
                  {lead.phone ? (
                    <span className="small muted">{lead.phone}</span>
                  ) : null}
                  <span className="lead-kind">
                    {lead.kind === "visit" ? "Visit request" : "Email"}
                  </span>
                </div>
                <time dateTime={lead.created_at}>
                  {new Date(lead.created_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
              </div>
              <p>{lead.note || "No question included."}</p>
              <span className="small muted">
                {lead.notification_status === "sent"
                  ? "Email notification sent"
                  : lead.notification_status === "failed"
                    ? "Saved here. Email notification could not be delivered."
                    : lead.notification_status === "pending"
                      ? "Email notification pending"
                      : "Saved in this chatbot"}
              </span>
            </article>
          ))}
        </div>
      ) : (
        <div className="studio-empty">
          <span className="studio-empty-icon" aria-hidden="true">
            <EnvelopeSimpleOpen size={22} />
          </span>
          <h2>A quiet inbox, for now.</h2>
          <p>
            When a visitor leaves their email, after a missed answer, a booking or while the shop is
            closed, you’ll find them here with their question.
          </p>
          <figure className="studio-example" inert>
            <figcaption>
              <span className="studio-tag">Example</span> What a lead looks like
            </figcaption>
            <div className="studio-example-row">
              <strong>sam@example.com</strong>
              <span className="small muted">Today, 14:02 · after a question it couldn’t answer</span>
              <p>“Can I pick up my order in the shop on Saturday?”</p>
            </div>
          </figure>
        </div>
      )}
      <section className="leads-export" aria-labelledby="leads-export-title">
        <h2 id="leads-export-title">Send new leads somewhere automatically</h2>
        <p className="small muted">
          {shop.webhook_url
            ? "Connected: every new lead and booking is sent to your webhook address."
            : "Every new lead and booking can go straight to Google Sheets, or through Zapier to Mailchimp, HubSpot and 5,000 other apps."}
        </p>
        <details>
          <summary>Google Sheets (free, 2 minutes)</summary>
          <ol className="small">
            <li>Open a new Google Sheet, then Extensions → Apps Script.</li>
            <li>Delete what is there, paste the code below and press Save.</li>
            <li>Deploy → New deployment → type Web app. Execute as Me, who has access Anyone. Deploy and allow.</li>
            <li>
              Copy the Web app URL and paste it in <a href={`/dashboard/${slug}/settings#webhook-url`}>Settings → Webhook URL</a>.
            </li>
          </ol>
          <CopyBox text={SHEETS_SCRIPT} label="Copy the script" />
        </details>
        <details>
          <summary>Zapier, Make, Mailchimp, HubSpot</summary>
          <p className="small">
            In Zapier choose the trigger Webhooks by Zapier → Catch Hook, copy its address and paste it in{" "}
            <a href={`/dashboard/${slug}/settings#webhook-url`}>Settings → Webhook URL</a>. Then add a Mailchimp,
            HubSpot or any other step. Each lead arrives with its email, page and question (event lead.created).
            Only add people to a mailing list if they agreed to it.
          </p>
        </details>
      </section>
    </DashboardShell>
  );
}

/** Google Apps Script: appends each new Welcly lead or booking as a row. Cells that start like a
 * formula are stored as text, so a visitor can't put a formula in the owner's sheet. */
const SHEETS_SCRIPT = `function doPost(e) {
  var m = JSON.parse(e.postData.contents);
  if (m.event !== "lead.created" && m.event !== "booking.created") return ContentService.createTextOutput("ignored");
  var d = m.data || {};
  var t = function (v) { v = String(v == null ? "" : v); return /^[=+\\-@]/.test(v) ? "'" + v : v; };
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(["Date", "Type", "Email", "Phone", "Name", "Question or note", "Page"]);
  sheet.appendRow([m.created_at, m.event === "lead.created" ? "Lead" : "Booking", t(d.email), t(d.phone), t(d.visitor_name || d.name), t(d.transcript || d.note), t(d.page_url)]);
  return ContentService.createTextOutput("ok");
}`;
