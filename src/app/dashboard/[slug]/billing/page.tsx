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
        <h1>Billing</h1>
        <p>
          Draft is free while you try it. Paid plans are coming soon, and you will be able to
          upgrade here.
        </p>
      </div>
      <BillingPanel shop={shop} />
    </DashboardShell>
  );
}
