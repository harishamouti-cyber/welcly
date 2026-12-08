import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { body, failure, HttpError, limited, sameOrigin, shopOrigins } from "@/lib/security";
import { extractCurrencySymbol, parsePriceCents } from "@/lib/revenue";
import { getShopMetrics, incrementShopMetric } from "@/lib/metrics";

export const runtime = "nodejs";

function corsHeaders(origin: string | null) {
  return origin
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        Vary: "Origin",
      }
    : undefined;
}

export async function OPTIONS(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const shop = await getShop(slug);
  const origin = req.headers.get("origin");
  if (!shop || !origin || !shopOrigins(shop, [appUrl]).has(origin)) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

/**
 * Lightweight, PII-free atomic event counter for product clicks, add-to-carts, and leave offers.
 * Uses public.shop_daily_metrics (ON CONFLICT DO UPDATE) so concurrent traffic never drops counts.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");

    const origin = req.headers.get("origin");
    const allowed = shopOrigins(shop, [appUrl]);
    const isAllowedEmbedOrigin = Boolean(origin && allowed.has(origin));
    if (!isAllowedEmbedOrigin) sameOrigin(req);

    await limited(req, `events:${shop.id}`, 60, 60);
    const data = await body(
      req,
      z.object({
        kind: z.enum([
          "product_click",
          "add_to_cart",
          "offer_shown",
          "offer_clicked",
          "offer_copied",
        ]),
        product_id: z.string().trim().max(120).optional(),
        price_raw: z.string().trim().max(40).optional(),
        price_label: z.string().trim().max(40).optional(),
      }),
    );

    const priceCents = parsePriceCents(data.price_raw, data.price_label);
    const currency = data.price_label
      ? extractCurrencySymbol(data.price_label)
      : undefined;

    await incrementShopMetric(shop.id, data.kind, {
      delta: 1,
      cents: data.kind === "add_to_cart" ? priceCents : 0,
    });

    // Only touch shop.setup when add_to_cart carries a product_id for Shopify order attribution
    // or a new currency symbol — never for high-frequency click/offer counters.
    if (
      data.kind === "add_to_cart" &&
      (data.product_id || (currency && !shop.setup?.sales_currency))
    ) {
      const setup = { ...(shop.setup || {}) };
      if (currency && !setup.sales_currency) setup.sales_currency = currency;
      if (data.product_id) {
        const recent = Array.isArray(setup.recent_carted_ids)
          ? [...setup.recent_carted_ids]
          : [];
        recent.push({
          id: data.product_id,
          price_cents: priceCents,
          at: new Date().toISOString(),
        });
        setup.recent_carted_ids = recent.slice(-80);
      }
      await updateShop(shop.id, { setup });
    }

    const metrics = await getShopMetrics(shop.id);
    return Response.json(
      {
        ok: true,
        sales_clicks:
          (shop.setup?.sales_clicks || 0) + (metrics.product_click?.count || 0),
        sales_carts:
          (shop.setup?.sales_carts || 0) + (metrics.add_to_cart?.count || 0),
        sales_cart_value_cents:
          (shop.setup?.sales_cart_value_cents || 0) +
          (metrics.add_to_cart?.amount_cents || 0),
        sales_orders: shop.setup?.sales_orders || 0,
        sales_revenue_cents: shop.setup?.sales_revenue_cents || 0,
        offer_shown:
          (shop.setup?.offer_shown || 0) + (metrics.offer_shown?.count || 0),
        offer_clicked:
          (shop.setup?.offer_clicked || 0) + (metrics.offer_clicked?.count || 0),
        offer_copied:
          (shop.setup?.offer_copied || 0) + (metrics.offer_copied?.count || 0),
      },
      { headers: isAllowedEmbedOrigin ? corsHeaders(origin) : undefined },
    );
  } catch (error) {
    return failure(error);
  }
}
