import { leaveOffer, leaveOfferCode, shopifyDiscountUrl } from "@/lib/offer";
import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { shopOrigins } from "@/lib/security";
import { botName, isPro } from "@/lib/types";
import { contrastInk } from "@/lib/contrast";
import { after } from "next/server";
import { markSetup } from "@/lib/setup";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params,
    shop = await getShop(slug);
  if (!shop) return Response.json({ error: "Not found" }, { status: 404 });
  const origin = new URL(req.url).searchParams.get("origin");
  const allowed = shopOrigins(shop, [appUrl]);
  if (!origin || !allowed.has(origin))
    return Response.json({ error: "Origin not enabled" }, { status: 403 });
  // First time the widget loads on a real site (not Welcly's own preview), tick "installed".
  if (origin !== new URL(appUrl).origin && !shop.setup?.widget_seen_at) {
    after(() =>
      markSetup(shop, {
        widget_seen_at: new Date().toISOString(),
        widget_seen_host: new URL(origin).hostname,
      }).catch(() => undefined),
    );
  }
  const offerCode = leaveOfferCode(shop.setup);
  const isShopifyShop = Boolean(
    shop.shopify_domain ||
      shop.catalog?.some((c) => /\/products\//.test(c.url) && Boolean(c.variant_id)),
  );
  const applyUrl =
    offerCode && isShopifyShop
      ? shopifyDiscountUrl(offerCode, origin || shop.shopify_domain || shop.site_url)
      : null;
  return Response.json(
    {
      name: shop.name,
      bot_name: botName(shop),
      brand_color: shop.brand_color,
      brand_ink: contrastInk(shop.brand_color || "#2D5BFF"),
      widget_theme: shop.setup?.widget_theme || "light",
      logo_url: shop.logo_url || null,
      launcher_position: shop.launcher_position || "right",
      show_powered_by: isPro(shop) ? shop.show_powered_by !== false : true,
      greeting: shop.greeting,
      proactive_enabled: shop.setup?.proactive_enabled === true,
      leave_offer: leaveOffer(shop.setup),
      leave_offer_code: offerCode,
      leave_offer_apply_url: applyUrl,
      proactive_message:
        shop.setup?.proactive_message ||
        "Questions about sizing or shipping for this item?",
    },
    {
      headers: {
        "Access-Control-Allow-Origin": origin,
        Vary: "Origin",
        "Cache-Control": "no-store",
      },
    },
  );
}
