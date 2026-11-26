import { z } from "zod";
import { getShop } from "@/lib/store";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { getShopifyToken } from "@/lib/secrets";
import { lookupOrder, normalizeOrderNumber } from "@/lib/shopify-orders";

export const runtime = "nodejs";

/** Visitor order lookup. Both the order number and its email must match. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop || !shop.order_lookup_enabled || !shop.shopify_domain)
      throw new HttpError(404, "Order lookup is not available for this shop.");
    const data = await body(
      req,
      z.object({
        order: z.string().trim().min(1).max(40),
        email: z.string().trim().max(254),
      }),
    );
    // Tight limits: guessing order numbers or emails gets nowhere fast.
    await limited(req, `order:${shop.id}`, 6, 900);
    await limited(req, `order-n:${shop.id}:${normalizeOrderNumber(data.order) || "x"}`, 8, 3600);
    const token = await getShopifyToken(shop.id);
    if (!token) throw new HttpError(404, "Order lookup is not available for this shop.");
    try {
      const result = await lookupOrder({
        domain: shop.shopify_domain,
        token,
        orderNumber: data.order,
        email: data.email,
      });
      return Response.json({ content: result.reply, found: result.found });
    } catch (error) {
      console.error("Welcly order lookup failed:", error instanceof Error ? error.message : error);
      return Response.json({
        content:
          "I can’t reach the shop’s order system right now. Leave your email and the shop will reply.",
        found: false,
        offline: true,
      });
    }
  } catch (error) {
    return failure(error);
  }
}
