import { shopFromBearer } from "@/lib/api-auth";
import { failure } from "@/lib/security";
import { messageCapForPlan, messagesUsed } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const shop = await shopFromBearer(req);
    const period = new Date().toISOString().slice(0, 7);
    const used = await messagesUsed(shop);
    const cap = messageCapForPlan(shop.plan, shop.plan_status);
    return Response.json({
      plan: shop.plan || "draft",
      period,
      messages_used: used,
      /** Messages are shared across every chatbot on the account. */
      scope: shop.owner_id ? "account" : "chatbot",
      messages_cap: cap,
      messages_remaining: Math.max(0, cap - used),
    });
  } catch (error) {
    return failure(error);
  }
}
