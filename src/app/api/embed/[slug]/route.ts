import { leaveOfferConfig, shopifyDiscountUrl } from "@/lib/offer";
import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { shopOrigins } from "@/lib/security";
import { botName, isPro } from "@/lib/types";
import { contrastInk } from "@/lib/contrast";
import { after } from "next/server";
import { markSetup } from "@/lib/setup";
import { sharedCache, weakEtag } from "@/lib/rate-limit";

type CachedEmbedShop = {
  id: string;
  slug: string;
  name: string;
  bot_name: string;
  brand_color: string | null;
  brand_ink: string;
  widget_theme: "light" | "dark" | "auto";
  logo_url: string | null;
  launcher_position: string;
  show_powered_by: boolean;
  greeting: string | null;
  paused: boolean;
  proactive_enabled: boolean;
  proactive_message: string;
  leave_offer: string | null;
  leave_offer_code: string | null;
  leave_offer_trigger: "leaving" | "idle" | "cart";
  leave_offer_pages: "all" | "products";
  leave_offer_allow_checkout: boolean;
  is_shopify: boolean;
  shopify_domain: string | null;
  site_url: string;
  widget_seen: boolean;
  allowed_origins: string[];
};

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const cached = await sharedCache<CachedEmbedShop | null>(
    `embed:${slug}`,
    30,
    async () => {
      const shop = await getShop(slug);
      if (!shop) return null;
      const offer = shop.paused ? null : leaveOfferConfig(shop.setup);
      const isShopify = Boolean(
        shop.shopify_domain ||
          shop.catalog?.some(
            (c) => /\/products\//.test(c.url) && Boolean(c.variant_id),
          ),
      );
      return {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        bot_name: botName(shop),
        brand_color: shop.brand_color,
        brand_ink: contrastInk(shop.brand_color || "#2D5BFF"),
        widget_theme: shop.setup?.widget_theme || "light",
        logo_url: shop.logo_url || null,
        launcher_position: shop.launcher_position || "right",
        show_powered_by: isPro(shop) ? shop.show_powered_by !== false : true,
        greeting: shop.greeting || null,
        paused: shop.paused === true,
        proactive_enabled: !shop.paused && shop.setup?.proactive_enabled === true,
        proactive_message:
          shop.setup?.proactive_message ||
          "Questions about sizing or shipping for this item?",
        leave_offer: offer?.text || null,
        leave_offer_code: offer?.code || null,
        leave_offer_trigger: offer?.trigger || "leaving",
        leave_offer_pages: offer?.pages || "all",
        leave_offer_allow_checkout: offer?.allowCheckout === true,
        is_shopify: isShopify,
        shopify_domain: shop.shopify_domain || null,
        site_url: shop.site_url,
        widget_seen: Boolean(shop.setup?.widget_seen_at),
        allowed_origins: [...shopOrigins(shop, [appUrl])],
      };
    },
  );
  if (!cached) return Response.json({ error: "Not found" }, { status: 404 });

  const origin = new URL(req.url).searchParams.get("origin");
  if (!origin || !cached.allowed_origins.includes(origin))
    return Response.json({ error: "Origin not enabled" }, { status: 403 });

  const isPreview = origin === new URL(appUrl).origin;
  // First time the widget loads on a real site (not Welcly's own preview), tick "installed".
  if (!isPreview && !cached.widget_seen) {
    cached.widget_seen = true;
    after(async () => {
      const fresh = await getShop(slug).catch(() => null);
      if (!fresh || fresh.setup?.widget_seen_at) return;
      await markSetup(fresh, {
        widget_seen_at: new Date().toISOString(),
        widget_seen_host: new URL(origin).hostname,
      }).catch(() => undefined);
    });
  }

  const applyUrl =
    cached.leave_offer_code && cached.is_shopify
      ? shopifyDiscountUrl(
          cached.leave_offer_code,
          origin || cached.shopify_domain || cached.site_url,
        )
      : null;

  const payload = JSON.stringify({
    name: cached.name,
    bot_name: cached.bot_name,
    brand_color: cached.brand_color,
    brand_ink: cached.brand_ink,
    widget_theme: cached.widget_theme,
    logo_url: cached.logo_url,
    launcher_position: cached.launcher_position,
    show_powered_by: cached.show_powered_by,
    greeting: cached.greeting,
    paused: cached.paused,
    proactive_enabled: cached.proactive_enabled,
    leave_offer: cached.leave_offer,
    leave_offer_code: cached.leave_offer_code,
    leave_offer_apply_url: applyUrl,
    leave_offer_trigger: cached.leave_offer_trigger,
    leave_offer_pages: cached.leave_offer_pages,
    leave_offer_allow_checkout: cached.leave_offer_allow_checkout,
    proactive_message: cached.proactive_message,
  });

  const etag = weakEtag(payload);
  const cacheControl = cached.widget_seen
    ? "public, max-age=60, s-maxage=300, stale-while-revalidate=86400"
    : "no-store";
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    ETag: etag,
    "Cache-Control": cacheControl,
  };
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(payload, { status: 200, headers });
}
