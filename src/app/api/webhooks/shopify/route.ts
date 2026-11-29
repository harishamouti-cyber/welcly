import { failure, HttpError } from "@/lib/security";
import { getShopByShopifyDomain, updateShop } from "@/lib/store";
import { setShopifyToken } from "@/lib/secrets";
import { normalizeShopDomain } from "@/lib/shopify-orders";
import {
  applyShopifyProductWebhook,
  verifyShopifyWebhookHmac,
} from "@/lib/shopify-oauth";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const hmac = req.headers.get("x-shopify-hmac-sha256");
    if (!verifyShopifyWebhookHmac(rawBody, hmac)) {
      throw new HttpError(401, "Invalid Shopify webhook signature.");
    }
    const topic = (req.headers.get("x-shopify-topic") || "").toLowerCase();
    const domain = normalizeShopDomain(req.headers.get("x-shopify-shop-domain") || "");
    if (!domain) return Response.json({ ok: true, ignored: "invalid-domain" });

    const shop = await getShopByShopifyDomain(domain);
    if (!shop) return Response.json({ ok: true, ignored: "unknown-shop" });

    if (topic === "app/uninstalled") {
      await setShopifyToken(shop.id, null);
      await updateShop(shop.id, { order_lookup_enabled: false });
      logEvent("shopify_webhook", { topic, shop: shop.slug, action: "uninstalled" });
      return Response.json({ ok: true });
    }

    if (
      topic === "products/create" ||
      topic === "products/update" ||
      topic === "products/delete"
    ) {
      const payload = JSON.parse(rawBody || "{}");
      const nextCatalog = applyShopifyProductWebhook(
        shop.catalog || [],
        topic,
        payload,
        shop.site_url,
      );
      await updateShop(shop.id, {
        catalog: nextCatalog,
        catalog_fetched_at: new Date().toISOString(),
        last_synced_at: new Date().toISOString(),
      });
      logEvent("shopify_webhook", {
        topic,
        shop: shop.slug,
        catalog_count: nextCatalog.length,
      });
    }

    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
