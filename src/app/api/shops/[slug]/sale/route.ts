import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { limited, shopOrigins } from "@/lib/security";
import { getConversation, touchConversation } from "@/lib/feature-store";
import { getShopSecrets } from "@/lib/secrets";
import { verifiedWooSale } from "@/lib/woo-orders";
import { attributeShopifyOrder } from "@/lib/revenue";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";

const schema = z.object({
  c: z.string().uuid(),
  o: z.string().max(20),
  k: z.string().max(60),
});

/**
 * WooCommerce thank-you page of a shopper who chatted in this browser tab: counted as a sale
 * after chatting once the shop's own WooCommerce confirms the order (see verifiedWooSale).
 * Shopify sales arrive through Shopify's order webhook instead.
 */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const origin = req.headers.get("origin") || "";
  const shop = await getShop(slug).catch(() => null);
  if (!shop || !origin || !shopOrigins(shop, [appUrl]).has(origin)) return new Response(null, { status: 403 });
  const headers = { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  try {
    await limited(req, `sale:${shop.id}`, 20, 3600);
    const raw = await req.text();
    if (raw.length > 2000) return new Response(null, { status: 413, headers });
    const data = schema.parse(JSON.parse(raw));
    const creds = (await getShopSecrets(shop.id)).woo;
    const chat = creds ? await getConversation(shop.id, data.c) : null;
    if (!creds || !chat) return new Response(null, { status: 204, headers });
    const sale = await verifiedWooSale({ creds, orderId: data.o, orderKey: data.k });
    if (!sale) return new Response(null, { status: 204, headers });
    const { setup, matched, attributedCents } = attributeShopifyOrder(shop.setup, {
      id: sale.id,
      currency: sale.currency,
      total_price: sale.total,
      note_attributes: [{ name: "welcly_chat", value: chat.id }],
    });
    if (matched) {
      await updateShop(shop.id, { setup });
      await touchConversation(chat.id, { converted_at: new Date().toISOString(), cart: null }).catch(() => {});
    }
    logEvent("woo_sale", { shop: shop.slug, attributed: matched, attributed_cents: attributedCents });
    return new Response(null, { status: 204, headers });
  } catch {
    return new Response(null, { status: 204, headers });
  }
}
