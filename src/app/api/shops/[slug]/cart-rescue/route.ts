import { z } from "zod";
import { getShop } from "@/lib/store";
import { sharedCache } from "@/lib/rate-limit";
import { pagesFor } from "@/lib/warm";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { buildCartRescueUpsell } from "@/lib/cart-rescue";

export const runtime = "nodejs";

const cartSchema = z.object({
  total: z.number().finite().min(0).max(100_000_000),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).optional().nullable(),
  items: z
    .array(z.string().transform((t) => t.trim().slice(0, 160)))
    .transform((a) => a.slice(0, 50))
    .optional(),
});

/**
 * Stateless, read-only Free-Shipping Threshold Upsell ("Cart Rescue"):
 * Compares the shopper's live cart total against the store's real free-shipping threshold
 * (extracted from crawled shipping pages) and returns up to 2 real in-stock catalog add-ons
 * that bridge a $10–$25 gap. Zero LLM calls, zero DB writes, zero hallucination.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    if (!/^[a-z0-9-]{1,90}$/.test(slug)) throw new HttpError(400, "Invalid shop.");
    const shop = await sharedCache(`chat-shop:${slug}`, 30, () => getShop(slug));
    if (!shop || shop.paused) {
      return Response.json({ upsell: null }, { headers: { "Cache-Control": "no-store" } });
    }
    const [, data] = await Promise.all([
      limited(req, `cart-rescue:${shop.id}`, 40, 600),
      body(req, cartSchema),
    ]);
    if (data.total <= 0) {
      return Response.json({ upsell: null }, { headers: { "Cache-Control": "no-store" } });
    }
    const pages = await pagesFor(shop);
    const upsell = buildCartRescueUpsell({
      pages,
      catalog: shop.catalog || [],
      cart: {
        total: data.total,
        currency: data.currency || null,
        items: data.items || [],
      },
    });
    return Response.json(
      { upsell },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return failure(err);
  }
}
