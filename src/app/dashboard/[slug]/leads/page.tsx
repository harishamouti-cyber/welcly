import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { getLeads } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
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
        <p className="small muted">The conversations to carry on</p>
        <h1>Leads</h1>
        <p>
          Visitors who left an email or phone — after a missed answer, a
          booking, or when the shop was closed.
        </p>
        <p>
          <a className="btn secondary" href={`/api/shops/${slug}/leads/export`}>
            Download CSV
          </a>
        </p>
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
        <div className="empty-state">
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="5"
              width="18"
              height="14"
              rx="2"
              stroke="currentColor"
            />
            <path d="m3 6 9 7 9-7" stroke="currentColor" />
          </svg>
          <h2>A quiet inbox, for now.</h2>
          <p>
            When a visitor leaves their email, you’ll find their question here.
          </p>
        </div>
      )}
    </DashboardShell>
  );
}
