import { failure, HttpError } from "@/lib/security";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { dueForFollowup, followupEmail, GIVE_UP_MS, WAIT_MS } from "@/lib/cart-followup";
import { botName, type CartSummary } from "@/lib/types";
import { logEvent } from "@/lib/log";
import { runRestock } from "@/lib/restock-run";

export const runtime = "nodejs";
export const maxDuration = 60;

const CART_CONCURRENCY = 8;

/**
 * Sends the one abandoned-cart email for each shop that turned it on.
 * Batch-fetches all referenced shops in 1 query (eliminating N+1) and dispatches emails
 * with 8-way bounded concurrency + Resend Idempotency-Key. Also sends back-in-stock emails.
 */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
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

    const dueRows = (rows || []).filter((row) => dueForFollowup(row, now));
    const shopIds = [...new Set(dueRows.map((r) => String(r.shop_id)))];
    const shops = new Map<
      string,
      { name: string; bot_name: string | null; site_url: string; notify_email: string | null; on: boolean }
    >();

    // Single batched query for all shops instead of N+1 sequential queries.
    if (shopIds.length) {
      const { data: shopRows } = await db
        .from("shops")
        .select("id,name,bot_name,site_url,notify_email,setup,paused")
        .in("id", shopIds);
      for (const shop of shopRows || []) {
        shops.set(String(shop.id), {
          name: shop.name || "",
          bot_name: shop.bot_name || null,
          site_url: shop.site_url || "",
          notify_email: shop.notify_email || null,
          on: Boolean(
            !shop.paused &&
              (shop.setup as { cart_followup_enabled?: boolean } | null)
                ?.cart_followup_enabled,
          ),
        });
      }
    }

    let sent = 0;
    const processOne = async (row: (typeof dueRows)[number]): Promise<boolean> => {
      const shop = shops.get(String(row.shop_id));
      if (!shop || !shop.on || !shop.name) return false;
      // Claim it first: only the run that flips cart_reminded_at from empty sends the email.
      const { data: claimed } = await db
        .from("shop_conversations")
        .update({ cart_reminded_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("cart_reminded_at", null)
        .select("id");
      if (!claimed?.length) return false;
      const email = followupEmail({
        shopName: shop.name,
        botName: botName({ bot_name: shop.bot_name } as never),
        siteUrl: shop.site_url,
        cart: row.cart as CartSummary,
      });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `cart-${row.id}`,
        },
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
      logEvent("cart_followup", { shop: row.shop_id, ok: Boolean(res?.ok) });
      return Boolean(res?.ok);
    };

    for (let i = 0; i < dueRows.length; i += CART_CONCURRENCY) {
      const results = await Promise.all(
        dueRows.slice(i, i + CART_CONCURRENCY).map(processOne),
      );
      for (const ok of results) if (ok) sent++;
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
