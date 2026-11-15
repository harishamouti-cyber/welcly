import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { getPastedContent } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
import { SettingsForm } from "@/components/settings-form";
import { WebsiteContent } from "@/components/website-content";
import { MESSAGE_CAP } from "@/lib/config";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Clerk settings",
  robots: { index: false, follow: false },
};
export default async function Settings({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params,
    shop = await ownedShop(slug),
    pasted = await getPastedContent(shop.id);
  return (
    <DashboardShell shop={shop} active="/settings">
      <div className="dashboard-heading">
        <p className="small muted">A welcome in your own words</p>
        <h1>Make yourself at home.</h1>
        <p>A few small touches to make the clerk yours.</p>
      </div>
      <SettingsForm
        shop={{
          slug: shop.slug,
          name: shop.name,
          greeting: shop.greeting,
          unknown_reply: shop.unknown_reply,
          brand_color: shop.brand_color,
          visits_enabled: shop.visits_enabled,
          notify_email: shop.notify_email,
        }}
      />
      <WebsiteContent
        slug={shop.slug}
        siteUrl={shop.site_url}
        initialPasted={pasted}
      />
      <p className="allowance small muted">
        {shop.message_period === new Date().toISOString().slice(0, 7)
          ? shop.message_count
          : 0}{" "}
        of {MESSAGE_CAP.toLocaleString("en-US")} messages used this calendar
        month.
      </p>
    </DashboardShell>
  );
}
