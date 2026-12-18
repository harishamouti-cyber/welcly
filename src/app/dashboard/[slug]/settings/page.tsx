import { getShopMetrics } from "@/lib/metrics";
import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import Link from "next/link";
import { DashboardShell, MORE_SETTINGS } from "@/components/dashboard-shell";
import { SettingsForm } from "@/components/settings-form";
import { ApiKeyButton } from "@/components/api-key-button";
import { DeleteChatbot } from "@/components/delete-chatbot";
import { OrderLookupPanel } from "@/components/order-lookup-panel";
import { WooOrderPanel } from "@/components/woo-order-panel";
import { ChannelsPanel } from "@/components/channels-panel";
import { PrivacyPanel } from "@/components/privacy-panel";
import { LeadsConnect } from "@/components/leads-connect";
import { getShopifyToken, getShopSecrets } from "@/lib/secrets";
import { normalizeShopDomain } from "@/lib/shopify-orders";
import { shopifyOAuthConfigured } from "@/lib/shopify-oauth";
import { messageCapForPlan, messagesUsed } from "@/lib/store";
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
  const shopifyConnected = Boolean(await getShopifyToken(shop.id));
  // Offer counts live in the daily metrics table now; add them to the older totals in setup.
  const metrics = await getShopMetrics(shop.id).catch(() => ({}) as Awaited<ReturnType<typeof getShopMetrics>>);
  const offerTotals = {
    offer_shown: (shop.setup?.offer_shown || 0) + (metrics.offer_shown?.count || 0),
    offer_clicked: (shop.setup?.offer_clicked || 0) + (metrics.offer_clicked?.count || 0),
    offer_copied: (shop.setup?.offer_copied || 0) + (metrics.offer_copied?.count || 0),
  };
  const woo = await getShopSecrets(shop.id)
    .then((s) => s.woo || null)
    .catch(() => null);
  return (
    <DashboardShell shop={shop} active="/settings">
      <div className="dashboard-heading">
        <h1>Appearance and behaviour</h1>
        <p>Name, welcome message, tone, color, embed domains, lead capture, booking and languages.</p>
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
          bot_name: shop.bot_name || "Mae",
          tone: shop.tone || "friendly",
          leads_enabled: shop.leads_enabled !== false,
          booking_enabled: shop.booking_enabled !== false,
          languages: shop.languages || [],
          setup: { ...shop.setup, ...offerTotals },
        }}
      />
      <OrderLookupPanel
        slug={shop.slug}
        enabled={shop.order_lookup_enabled === true}
        connected={shopifyConnected}
        domain={shop.shopify_domain || null}
        suggestedDomain={normalizeShopDomain(shop.site_url)}
        oauthReady={shopifyOAuthConfigured()}
        webhooksRegisteredAt={shop.setup?.shopify_webhooks_registered_at || null}
      />
      {!shopifyConnected ? (
        <WooOrderPanel
          slug={shop.slug}
          connected={Boolean(woo)}
          site={woo?.site || null}
          suggestedSite={new URL(shop.site_url).origin}
        />
      ) : null}
      <LeadsConnect slug={shop.slug} connected={Boolean(shop.webhook_url)} />
      <ChannelsPanel slug={shop.slug} />
      <ApiKeyButton slug={shop.slug} />
      <PrivacyPanel slug={shop.slug} />
      <nav className="studio-card settings-more" aria-labelledby="more-settings-title">
        <h2 id="more-settings-title">More settings</h2>
        <ul>
          {MORE_SETTINGS.map(([suffix, label, hint, Glyph]) => (
            <li key={suffix}>
              <Link href={`/dashboard/${shop.slug}${suffix}`}>
                <Glyph size={18} aria-hidden="true" />
                <span>
                  <strong>{label}</strong>
                  <span className="small muted">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="allowance small muted">
        {(await messagesUsed(shop)).toLocaleString("en-US")} of{" "}
        {messageCapForPlan(shop.plan, shop.plan_status).toLocaleString("en-US")} messages used this calendar
        month{shop.owner_id ? ", across all your chatbots" : ""}.
      </p>
      {shop.owner_id ? (
        <DeleteChatbot slug={shop.slug} name={shop.name} />
      ) : (
        <p className="small muted danger-note">
          Claim this chatbot with your email to keep it, or to delete it. Without a claim, this
          browser can open the draft for seven days.
        </p>
      )}
    </DashboardShell>
  );
}
