import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { SettingsForm } from "@/components/settings-form";
import { ApiKeyButton } from "@/components/api-key-button";
import { messageCapForPlan } from "@/lib/store";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Appearance",
  robots: { index: false, follow: false },
};
export default async function Settings({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params,
    shop = await ownedShop(slug);
  return (
    <DashboardShell shop={shop} active="/settings">
      <div className="dashboard-heading">
        <p className="small muted">Appearance and tone</p>
        <h1>Make Mae yours.</h1>
        <p>Greeting, color, and the line she uses when the site does not say.</p>
      </div>
      <SettingsForm
        shop={{
          id: shop.id,
          slug: shop.slug,
          name: shop.name,
          greeting: shop.greeting,
          unknown_reply: shop.unknown_reply,
          brand_color: shop.brand_color,
          visits_enabled: shop.visits_enabled,
          notify_email: shop.notify_email,
          logo_url: shop.logo_url || null,
          brand_font: shop.brand_font || null,
          brand_locked: Boolean(shop.brand_locked),
          catalog_fetched_at: shop.catalog_fetched_at || null,
          site_url: shop.site_url,
          starter_questions: shop.starter_questions || [],
          launcher_position: shop.launcher_position || "right",
          show_powered_by: shop.show_powered_by !== false,
          auto_language: shop.auto_language !== false,
          plan: shop.plan || "draft",
          allowed_domains: shop.allowed_domains || [],
          instructions: shop.instructions || "",
          excluded_paths: shop.excluded_paths || [],
          webhook_url: shop.webhook_url || "",
          api_key_prefix: shop.api_key_prefix || null,
        }}
      />
      <ApiKeyButton slug={shop.slug} />
      <p className="allowance small muted">
        {shop.message_period === new Date().toISOString().slice(0, 7)
          ? shop.message_count
          : 0}{" "}
        of {messageCapForPlan(shop.plan, shop.plan_status).toLocaleString("en-US")} messages used this calendar
        month.
      </p>
    </DashboardShell>
  );
}
