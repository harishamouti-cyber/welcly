import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { BillingPanel } from "@/components/billing-panel";
import { formatRevenue, lastMonthSales } from "@/lib/revenue";
import { getLeads } from "@/lib/store";
import { PLAN_LIMITS } from "@/lib/plans";
import { billingConfigured } from "@/lib/billing";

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
  const leads = await getLeads(shop.id);
  const month = lastMonthSales(shop.setup);
  const cur = shop.setup?.sales_currency || "$";
  const price = PLAN_LIMITS[shop.plan || "draft"]?.priceUsd || 0;
  const allTime = shop.setup?.chat_revenue_cents || 0;
  return (
    <DashboardShell shop={shop} active="/billing">
      <div className="dashboard-heading">
        <h1>Billing</h1>
        <p>
          The Free plan costs nothing and needs no card. Paid plans are coming soon, and you will
          be able to upgrade here.
        </p>
      </div>
      <section className="studio-card" aria-labelledby="value-title">
        <h2 id="value-title">What Welcly did for you</h2>
        <ul className="value-list">
          {/* Rows of zeros say nothing to a new shop: each row shows once it has something in it. */}
          {month.cents > 0 ? (
            <li>
              <strong>{formatRevenue(month.cents, cur)}</strong> in sales after chatting in the last
              30 days ({month.orders} {month.orders === 1 ? "order" : "orders"})
            </li>
          ) : null}
          {allTime > 0 ? (
            <li>
              <strong>{formatRevenue(allTime, cur)}</strong> in sales after chatting since you started
            </li>
          ) : null}
          {leads.length ? (
            <li>
              <strong>{leads.length}</strong> {leads.length === 1 ? "email" : "emails"} from shoppers
              you can follow up
            </li>
          ) : null}
          <li>
            <strong>{shop.message_count.toLocaleString("en-GB")}</strong>{" "}
            {shop.message_count === 1 ? "message" : "messages"} answered this month
          </li>
        </ul>
        <p className="small muted">
          {price
            ? `Your plan is $${price} a month.`
            : "You are on the Free plan, so all of this cost you nothing."}{" "}
          {allTime > 0
            ? "Sales are counted when a shopper who chatted places an order on your connected store."
            : "Connect your store in Settings and sales after a chat show up here too."}
        </p>
      </section>
      <BillingPanel shop={shop} open={billingConfigured()} />
    </DashboardShell>
  );
}
