import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { BillingPanel } from "@/components/billing-panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Billing",
  robots: { index: false, follow: false },
};

export default async function BillingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  return (
    <DashboardShell shop={shop} active="/billing">
      <div className="dashboard-heading">
        <p className="small muted">Keep the counter open</p>
        <h1>Billing</h1>
        <p>
          Checkout is scaffolded for Lemon Squeezy or Polar. Add the env vars
          when you’re ready — no live keys are required in the repo.
        </p>
      </div>
      <BillingPanel shop={shop} />
    </DashboardShell>
  );
}
