import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/** Lightweight, PII-free sales attribution counter for product clicks and Shopify add-to-carts. */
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
      }),
    );
    const setup = { ...(shop.setup || {}) };
    if (data.kind === "add_to_cart") {
      setup.sales_carts = (setup.sales_carts || 0) + 1;
    } else {
      setup.sales_clicks = (setup.sales_clicks || 0) + 1;
    }
    await updateShop(shop.id, { setup });
    return Response.json({
      ok: true,
      sales_clicks: setup.sales_clicks || 0,
      sales_carts: setup.sales_carts || 0,
    });
  } catch (error) {
    return failure(error);
  }
}
