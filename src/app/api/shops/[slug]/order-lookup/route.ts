import { recordAudit } from "@/lib/audit";
import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { body, failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { getShopifyToken, setShopifyToken } from "@/lib/secrets";
import { normalizeShopDomain, verifyShopifyConnection } from "@/lib/shopify-orders";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ slug: string }> };

async function owned(ctx: Ctx) {
  const { slug } = await ctx.params;
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  await requireOwner(shop);
  return shop;
}

/** Connection state only; the token itself never leaves the server. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const shop = await owned(ctx);
    return Response.json({
      enabled: shop.order_lookup_enabled === true,
      domain: shop.shopify_domain || null,
      connected: Boolean(await getShopifyToken(shop.id)),
    });
  } catch (error) {
    return failure(error);
  }
}

/** Connect (domain + token, checked against Shopify) or switch on/off. */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    await limited(req, `order-connect:${shop.id}`, 10, 3600);
    const data = await body(
      req,
      z.object({
        enabled: z.boolean(),
        domain: z.string().trim().max(200).optional(),
        token: z.string().trim().min(10).max(200).optional(),
      }),
    );
    let domain = shop.shopify_domain || null;
    if (data.domain !== undefined) {
      domain = normalizeShopDomain(data.domain);
      if (!domain)
        throw new HttpError(400, "Use your store’s myshopify.com address, like your-store.myshopify.com.");
    }
    if (data.token) {
      if (!domain) throw new HttpError(400, "Add your myshopify.com address first.");
      let storeName: string;
      try {
        storeName = await verifyShopifyConnection(domain, data.token);
      } catch (error) {
        const code = (error as { code?: string }).code;
        throw new HttpError(
          400,
          code === "scope"
            ? "That token works but can’t read orders. Give the app the read_orders scope and try again."
            : code === "auth"
              ? "Shopify didn’t accept that token. Copy the Admin API access token again."
              : "Couldn’t reach that store. Check the myshopify.com address.",
        );
      }
      await setShopifyToken(shop.id, data.token);
      await updateShop(shop.id, { shopify_domain: domain, order_lookup_enabled: data.enabled });
      await recordAudit(shop, "orders.connected", { platform: "shopify", domain });
      return Response.json({ ok: true, connected: true, enabled: data.enabled, domain, store: storeName });
    }
    const connected = Boolean(await getShopifyToken(shop.id));
    if (data.enabled && !connected)
      throw new HttpError(400, "Connect your Shopify store before turning order lookup on.");
    await updateShop(shop.id, { shopify_domain: domain, order_lookup_enabled: data.enabled });
    await recordAudit(shop, "settings.updated", { fields: ["order_lookup_enabled"], enabled: data.enabled });
    return Response.json({ ok: true, connected, enabled: data.enabled, domain });
  } catch (error) {
    return failure(error);
  }
}

/** Disconnect: delete the token and switch lookup off. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    await setShopifyToken(shop.id, null);
    await updateShop(shop.id, { order_lookup_enabled: false });
    await recordAudit(shop, "orders.disconnected", { platform: "shopify" });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
