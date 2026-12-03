import { recordAudit } from "@/lib/audit";
import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { body, failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { getShopSecrets, setShopSecret } from "@/lib/secrets";
import { fetchShopApi, sameSiteHost } from "@/lib/crawler";
import { validWooKeys, verifyWooConnection, wooBase } from "@/lib/woo-orders";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ slug: string }> };

async function owned(ctx: Ctx) {
  const { slug } = await ctx.params;
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  await requireOwner(shop);
  return shop;
}

/** Connection state only; the key never leaves the server. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const shop = await owned(ctx);
    const woo = (await getShopSecrets(shop.id)).woo;
    return Response.json({ connected: Boolean(woo), site: woo?.site || null, enabled: shop.order_lookup_enabled === true });
  } catch (error) {
    return failure(error);
  }
}

/** Connect a WooCommerce store (read-only REST key), checked against the store first. */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    await limited(req, `woo-connect:${shop.id}`, 10, 3600);
    const data = await body(
      req,
      z.object({
        site: z.string().trim().max(200).optional(),
        key: z.string().trim().max(80),
        secret: z.string().trim().max(80),
      }),
    );
    const site = wooBase(data.site || shop.site_url);
    if (!site) throw new HttpError(400, "Use your store’s https address, like https://yourshop.com.");
    // Only the shop's own website, never another server.
    if (!sameSiteHost(new URL(site).hostname, new URL(shop.site_url).hostname))
      throw new HttpError(400, "Use the same website this chatbot reads.");
    if (!validWooKeys(data.key, data.secret))
      throw new HttpError(400, "Paste the Consumer key (starts with ck_) and Consumer secret (starts with cs_).");
    const creds = { site, key: data.key, secret: data.secret };
    try {
      await verifyWooConnection(creds, (url, init) => fetchShopApi(url, init) as unknown as Promise<Response>);
    } catch (error) {
      const code = (error as { code?: string }).code;
      throw new HttpError(
        400,
        code === "auth"
          ? "WooCommerce didn’t accept that key. Copy the Consumer key and secret again."
          : code === "scope"
            ? "That key can’t read orders. Create it with Read permission."
            : "Couldn’t reach the WooCommerce API on that site. Check the address and that the REST API is on.",
      );
    }
    await setShopSecret(shop.id, "woo", creds);
    await updateShop(shop.id, { order_lookup_enabled: true });
    await recordAudit(shop, "orders.connected", { platform: "woocommerce", site });
    return Response.json({ ok: true, connected: true, enabled: true, site });
  } catch (error) {
    return failure(error);
  }
}

/** Disconnect: delete the key and switch lookup off (unless Shopify is connected). */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    await setShopSecret(shop.id, "woo", null);
    if (!shop.shopify_domain) await updateShop(shop.id, { order_lookup_enabled: false });
    await recordAudit(shop, "orders.disconnected", { platform: "woocommerce" });
    return Response.json({ ok: true, connected: false });
  } catch (error) {
    return failure(error);
  }
}
