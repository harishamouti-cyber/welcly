import { failure, HttpError } from "@/lib/security";
import { getShopByShopifyDomain, updateShop } from "@/lib/store";
import { setShopifyToken } from "@/lib/secrets";
import { normalizeShopDomain } from "@/lib/shopify-orders";
import {
  applyShopifyProductWebhook,
  verifyShopifyWebhookHmac,
} from "@/lib/shopify-oauth";
import { attributeShopifyOrder, chatTagOf, type ShopifyOrderPayload } from "@/lib/revenue";
import { getConversation, touchConversation } from "@/lib/feature-store";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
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
    const payload = JSON.parse(rawBody || "{}") as Record<string, unknown>;
    const domain = normalizeShopDomain(
      req.headers.get("x-shopify-shop-domain") ||
        (typeof payload.shop_domain === "string" ? payload.shop_domain : ""),
    );

    // Mandatory Shopify App Store GDPR compliance webhooks (must always verify HMAC and return 200).
    if (topic === "customers/data_request") {
      logEvent("shopify_webhook", { topic, domain: domain || "unknown", action: "data_request_ack" });
      return Response.json({ ok: true, topic });
    }

    if (topic === "customers/redact") {
      const shop = domain ? await getShopByShopifyDomain(domain) : null;
      const customer = payload.customer as { email?: string } | undefined;
      const email = typeof customer?.email === "string" ? customer.email.trim().toLowerCase() : "";
      if (shop && email && hasDatabase) {
        await Promise.all([
          adminDb().from("leads").delete().eq("shop_id", shop.id).ilike("email", email),
          adminDb()
            .from("shop_conversations")
            .delete()
            .eq("shop_id", shop.id)
            .ilike("handoff_email", email),
        ]);
      }
      logEvent("shopify_webhook", { topic, shop: shop?.slug || "unknown", action: "customer_redacted" });
      return Response.json({ ok: true, topic });
    }

    if (topic === "shop/redact") {
      const shop = domain ? await getShopByShopifyDomain(domain) : null;
      if (shop) {
        await setShopifyToken(shop.id, null);
        await updateShop(shop.id, {
          order_lookup_enabled: false,
          shopify_domain: null,
        });
      }
      logEvent("shopify_webhook", { topic, shop: shop?.slug || "unknown", action: "shop_redacted" });
      return Response.json({ ok: true, topic });
    }

    if (!domain) return Response.json({ ok: true, ignored: "invalid-domain" });
    const shop = await getShopByShopifyDomain(domain);
    if (!shop) return Response.json({ ok: true, ignored: "unknown-shop" });

    if (topic === "app/uninstalled") {
      await setShopifyToken(shop.id, null);
      await updateShop(shop.id, { order_lookup_enabled: false });
      logEvent("shopify_webhook", { topic, shop: shop.slug, action: "uninstalled" });
      return Response.json({ ok: true });
    }

    if (topic === "orders/create") {
      // The shopper who chatted bought: no follow-up email for their cart.
      const chatId = chatTagOf(payload as ShopifyOrderPayload);
      // Only this shop's own conversation (the tag comes from the shopper's browser).
      const chat = chatId ? await getConversation(shop.id, chatId).catch(() => null) : null;
      if (chat) {
        await touchConversation(chat.id, { converted_at: new Date().toISOString(), cart: null }).catch(() => {});
      }
      const { setup, matched, attributedCents } = attributeShopifyOrder(
        shop.setup,
        payload as ShopifyOrderPayload,
      );
      if (matched) {
        await updateShop(shop.id, { setup });
      }
      logEvent("shopify_webhook", {
        topic,
        shop: shop.slug,
        attributed: matched,
        attributed_cents: attributedCents,
      });
      return Response.json({ ok: true, attributed: matched, attributed_cents: attributedCents });
    }

    if (
      topic === "products/create" ||
      topic === "products/update" ||
      topic === "products/delete"
    ) {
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
