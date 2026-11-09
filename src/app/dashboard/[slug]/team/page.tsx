import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { listMembers } from "@/lib/feature-store";
import { TeamPanel } from "@/components/team-panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Team",
  robots: { index: false, follow: false },
};

export default async function TeamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const members = await listMembers(shop.id);
  return (
    <DashboardShell shop={shop} active="/team">
      <div className="dashboard-heading">
        <p className="small muted">Share the counter</p>
        <h1>Team seats</h1>
        <p>
          Invite another email to this clerk. They sign in with that address to
          open the dashboard.
        </p>
      </div>
      <TeamPanel slug={slug} members={members} />
    </DashboardShell>
  );
}
