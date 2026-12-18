import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { getLeads } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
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
              <a
                className="btn secondary lead-reply"
                href={`mailto:${lead.email}?subject=${encodeURIComponent(`Your question to ${shop.name}`)}&body=${encodeURIComponent(
                  lead.note ? `Hi,\n\nThanks for asking: “${lead.note.slice(0, 400)}”\n\n` : "Hi,\n\n",
                )}`}
              >
                Reply by email
              </a>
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
      <p className="small muted leads-connect-line">
        {shop.webhook_url ? "New leads are also sent to your webhook. " : ""}
        <a className="text-link" href={`/dashboard/${slug}/settings#send-leads`}>
          {shop.webhook_url ? "Change where leads go" : "Send new leads to Google Sheets, Zapier or HubSpot"}
        </a>
      </p>
    </DashboardShell>
  );
}
