import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import {
  extractCurrencySymbol,
  parsePriceCents,
  recordSalesEvent,
} from "@/lib/revenue";

export const runtime = "nodejs";

/** Lightweight, PII-free sales attribution counter for product clicks and add-to-carts. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await limited(req, `events:${shop.id}`, 60, 60);
    const data = await body(
      req,
      z.object({
        kind: z.enum(["product_click", "add_to_cart"]),
        product_id: z.string().trim().max(120).optional(),
        price_raw: z.string().trim().max(40).optional(),
        price_label: z.string().trim().max(40).optional(),
      }),
    );
    const setup = recordSalesEvent(shop.setup, {
      kind: data.kind,
      productId: data.product_id,
      priceCents: parsePriceCents(data.price_raw, data.price_label),
      currency: data.price_label ? extractCurrencySymbol(data.price_label) : undefined,
    });
    await updateShop(shop.id, { setup });
    return Response.json({
      ok: true,
      sales_clicks: setup.sales_clicks || 0,
      sales_carts: setup.sales_carts || 0,
      sales_cart_value_cents: setup.sales_cart_value_cents || 0,
      sales_orders: setup.sales_orders || 0,
      sales_revenue_cents: setup.sales_revenue_cents || 0,
    });
  } catch (error) {
    return failure(error);
  }
}
