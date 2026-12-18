import { CopyBox } from "./copy-box";

/** Settings: where new leads and bookings go (Google Sheets or Zapier, via the webhook). */
export function LeadsConnect({ slug, connected }: { slug: string; connected: boolean }) {
  return (
    <section id="send-leads" className="leads-export" aria-labelledby="leads-export-title">
        <h2 id="leads-export-title">Send new leads somewhere automatically</h2>
        <p className="small muted">
          {connected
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
              Copy the Web app URL and paste it in <a href={`/dashboard/${slug}/settings#webhook-url`}>Webhook URL</a> above.
            </li>
          </ol>
          <CopyBox text={SHEETS_SCRIPT} label="Copy the script" />
        </details>
        <details>
          <summary>Zapier, Make, Mailchimp, HubSpot</summary>
          <p className="small">
            In Zapier choose the trigger Webhooks by Zapier → Catch Hook, copy its address and paste it in{" "}
            <a href={`/dashboard/${slug}/settings#webhook-url`}>Webhook URL</a> above. Then add a Mailchimp,
            HubSpot or any other step. Each lead arrives with its email, page and question (event lead.created).
            Only add people to a mailing list if they agreed to it.
          </p>
        </details>
      </section>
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
