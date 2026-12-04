import { failure, HttpError } from "@/lib/security";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { dueForFollowup, followupEmail, GIVE_UP_MS, WAIT_MS } from "@/lib/cart-followup";
import { botName, type CartSummary } from "@/lib/types";
import { logEvent } from "@/lib/log";
import { runRestock } from "@/lib/restock-run";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Sends the one abandoned-cart email for each shop that turned it on. Runs on a schedule
 * (Vercel cron, and the hourly GitHub monitor when CRON_SECRET is set there). The email is
 * marked as sent before it goes out, so two runs at once can never send it twice. Also sends
 * back-in-stock emails (see restock-run.ts).
 */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
    if (!hasDatabase || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
      return Response.json({ ok: true, sent: 0, note: "email not configured" });
    const now = Date.now();
    const db = adminDb();
    const { data: rows, error } = await db
      .from("shop_conversations")
      .select("id,shop_id,cart,cart_at,cart_reminded_at,converted_at,handoff_email")
      .not("cart", "is", null)
      .is("cart_reminded_at", null)
      .is("converted_at", null)
      .not("handoff_email", "is", null)
      .lte("cart_at", new Date(now - WAIT_MS).toISOString())
      .gte("cart_at", new Date(now - GIVE_UP_MS).toISOString())
      .limit(200);
    if (error) throw new Error(error.message);
    let sent = 0;
    const shops = new Map<string, { name: string; bot_name: string | null; site_url: string; notify_email: string | null; on: boolean }>();
    for (const row of rows || []) {
      if (!dueForFollowup(row, now)) continue;
      if (!shops.has(row.shop_id)) {
        const { data: shop } = await db.from("shops").select("name,bot_name,site_url,notify_email,setup,paused").eq("id", row.shop_id).maybeSingle();
        shops.set(row.shop_id, {
          name: shop?.name || "",
          bot_name: shop?.bot_name || null,
          site_url: shop?.site_url || "",
          notify_email: shop?.notify_email || null,
          on: Boolean(shop && !shop.paused && (shop.setup as { cart_followup_enabled?: boolean } | null)?.cart_followup_enabled),
        });
      }
      const shop = shops.get(row.shop_id)!;
      if (!shop.on || !shop.name) continue;
      // Claim it first: only the run that flips cart_reminded_at from empty sends the email.
      const { data: claimed } = await db
        .from("shop_conversations")
        .update({ cart_reminded_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("cart_reminded_at", null)
        .select("id");
      if (!claimed?.length) continue;
      const email = followupEmail({
        shopName: shop.name,
        botName: botName({ bot_name: shop.bot_name } as never),
        siteUrl: shop.site_url,
        cart: row.cart as CartSummary,
      });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [row.handoff_email],
          ...(shop.notify_email ? { reply_to: shop.notify_email } : {}),
          subject: email.subject,
          text: email.text,
          html: email.html,
        }),
        signal: AbortSignal.timeout(10000),
      }).catch(() => null);
      if (res?.ok) sent++;
      logEvent("cart_followup", { shop: row.shop_id, ok: Boolean(res?.ok) });
    }
    // Back-in-stock emails ride on the same daily run.
    const restocked = await runRestock().catch((e) => {
      logEvent("restock_email", { ok: false, error: String(e).slice(0, 200) });
      return 0;
    });
    return Response.json({ ok: true, sent, restocked });
  } catch (error) {
    return failure(error);
  }
}
