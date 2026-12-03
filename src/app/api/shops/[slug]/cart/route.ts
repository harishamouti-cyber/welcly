import { z } from "zod";
import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { limited, shopOrigins } from "@/lib/security";
import { getConversation, touchConversation } from "@/lib/feature-store";
import { cleanCart } from "@/lib/cart-followup";

export const runtime = "nodejs";

const schema = z.object({
  conversation_id: z.string().uuid(),
  platform: z.enum(["shopify", "woocommerce"]),
  items: z.array(z.object({ title: z.unknown(), quantity: z.unknown() })).max(100),
  total: z.unknown().optional(),
  currency: z.unknown().optional(),
  cart_url: z.unknown().optional(),
});

/**
 * The shop's own page reports the cart of a shopper who chatted and agreed to be contacted
 * (the widget only sends this after that consent). Sent as text/plain so the browser needs no
 * extra permission request; accepted only from the shop's own site. An empty cart clears it.
 */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const origin = req.headers.get("origin") || "";
  const shop = await getShop(slug).catch(() => null);
  if (!shop || !origin || !shopOrigins(shop, [appUrl]).has(origin))
    return new Response(null, { status: 403 });
  const headers = { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  try {
    await limited(req, `cart:${shop.id}`, 30, 3600);
    const raw = await req.text();
    if (raw.length > 20_000) return new Response(null, { status: 413, headers });
    const data = schema.parse(JSON.parse(raw));
    const conversation = await getConversation(shop.id, data.conversation_id);
    // Only for a shopper who chatted here and left an email with consent.
    if (!conversation || !conversation.handoff_email) return new Response(null, { status: 204, headers });
    const cart = cleanCart(data, shop.site_url);
    await touchConversation(conversation.id, {
      cart,
      cart_at: cart ? new Date().toISOString() : null,
      // A changed cart after a follow-up does not get a second email (cart_reminded_at stays).
      preview: conversation.preview,
      last_at: conversation.last_at,
    });
    return new Response(null, { status: 204, headers });
  } catch {
    return new Response(null, { status: 400, headers });
  }
}
