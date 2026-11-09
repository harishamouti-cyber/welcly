import { failure, HttpError } from "@/lib/security";
import { verifyWebhookSignature } from "@/lib/billing";
import { getShop, updateShop } from "@/lib/store";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";

export const runtime = "nodejs";

/**
 * Lemon Squeezy / Polar webhook scaffold.
 * Activates plan=pro when a subscription is created/updated.
 */
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const signature =
      req.headers.get("x-signature") ||
      req.headers.get("polar-signature") ||
      req.headers.get("x-polar-signature");
    if (!verifyWebhookSignature(raw, signature))
      throw new HttpError(401, "Invalid webhook signature.");

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new HttpError(400, "Invalid JSON.");
    }

    type Custom = { shop_id?: string; shop_slug?: string };
    const meta = payload.meta as { custom_data?: Custom; event_name?: string } | undefined;
    const dataObj = payload.data as { metadata?: Custom; id?: string; attributes?: { customer_id?: string } } | undefined;
    const custom: Custom =
      meta?.custom_data ||
      dataObj?.metadata ||
      (payload.metadata as Custom | undefined) ||
      {};

    const shopId = custom.shop_id;
    const shopSlug = custom.shop_slug;
    let shop = shopSlug ? await getShop(shopSlug) : null;
    if (!shop && shopId && hasDatabase) {
      const { data } = await adminDb()
        .from("shops")
        .select("*")
        .eq("id", shopId)
        .maybeSingle();
      shop = data;
    }
    if (!shop) return Response.json({ ok: true, ignored: true });

    const event =
      String(
        (payload.meta as { event_name?: string })?.event_name ||
          payload.type ||
          payload.event ||
          "",
      ).toLowerCase();

    if (/cancel|expired|refund/.test(event)) {
      await updateShop(shop.id, {
        plan: "draft",
        plan_status: "inactive",
        show_powered_by: true,
      });
    } else if (/subscription|order|created|updated|active|paid/.test(event)) {
      await updateShop(shop.id, {
        plan: "pro",
        plan_status: "active",
        billing_customer_id:
          String(
            (payload.data as { attributes?: { customer_id?: string } })?.attributes
              ?.customer_id ||
              (payload.customer_id as string) ||
              shop.billing_customer_id ||
              "",
          ) || shop.billing_customer_id,
        billing_subscription_id:
          String(
            (payload.data as { id?: string })?.id ||
              (payload.subscription_id as string) ||
              shop.billing_subscription_id ||
              "",
          ) || shop.billing_subscription_id,
      });
    }

    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
