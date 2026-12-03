import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { TwoStepPanel } from "@/components/two-step-panel";
import { AUDIT_LABELS, listAudit } from "@/lib/audit";
import { authClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Security", robots: { index: false, follow: false } };

function describe(details: Record<string, unknown>) {
  const parts: string[] = [];
  if (Array.isArray(details.fields)) parts.push((details.fields as string[]).map((f) => f.replace(/_/g, " ")).join(", "));
  for (const k of ["channel", "platform", "title", "email", "path", "account"]) {
    if (typeof details[k] === "string") parts.push(String(details[k]));
  }
  return parts.join(" · ");
}

export default async function SecurityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await ownedShop(slug, "/security");
  const client = await authClient();
  const signedIn = Boolean(client && (await client.auth.getUser()).data.user);
  const entries = await listAudit(shop.id, 200).catch(() => []);
  return (
    <DashboardShell shop={shop} active="/security">
      <div className="dashboard-heading">
        <h1>Security</h1>
        <p>Two-step login for your account, and a record of who changed what in this chatbot.</p>
      </div>
      <TwoStepPanel slug={shop.slug} signedIn={signedIn} />
      <section className="activity-log" aria-labelledby="activity-title">
        <h2 id="activity-title">Activity</h2>
        {entries.length ? (
          <ol>
            {entries.map((e) => (
              <li key={e.id}>
                <span className="activity-what">
                  <strong>{AUDIT_LABELS[e.action] || e.action}</strong>
                  {describe(e.details) ? <span className="small muted"> {describe(e.details)}</span> : null}
                </span>
                <span className="small muted">
                  {e.actor_email || "Unknown"} ·{" "}
                  {new Date(e.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="small muted">Nothing yet. Changes to settings, connections, team and data appear here.</p>
        )}
      </section>
    </DashboardShell>
  );
}
