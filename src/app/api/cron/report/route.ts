import { failure, HttpError } from "@/lib/security";
import { botName, type SetupState } from "@/lib/types";
import { claimCron, releaseCron } from "@/lib/cron-lock";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { formatRevenue } from "@/lib/revenue";

export const runtime = "nodejs";
export const maxDuration = 60;

function weekBucket(now = new Date()) {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

async function countSince(
  table: "leads" | "bookings" | "messages",
  shopId: string,
  since: string,
  extra?: { role?: string; unknown?: boolean },
) {
  let query = adminDb()
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("shop_id", shopId)
    .gte("created_at", since);
  if (extra?.role) query = query.eq("role", extra.role);
  if (extra?.unknown != null) query = query.eq("unknown", extra.unknown);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count || 0;
}

/** Monday digest: questions, bookings, leads, missed questions. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
    if (!hasDatabase || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
      return Response.json({ ok: true, sent: 0, note: "email not configured" });

    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const bucket = weekBucket();
    let sent = 0;

    for (let from = 0; from < 400; from += 40) {
      const { data, error } = await adminDb()
        .from("shops")
        .select("id,name,notify_email,bot_name,setup")
        .not("notify_email", "is", null)
        .range(from, from + 39);
      if (error) throw new Error(error.message);
      if (!data?.length) break;

      for (const shop of data) {
        if (!shop.notify_email) continue;
        const [leads, bookings, missed] = await Promise.all([
          countSince("leads", shop.id, since),
          countSince("bookings", shop.id, since),
          countSince("messages", shop.id, since, {
            role: "user",
            unknown: true,
          }),
        ]);
        if (!leads && !bookings && !missed) continue;
        const job = `report:${shop.id}`;
        const claimed = await claimCron(job, bucket);
        if (!claimed) continue;
        const { data: previews } = await adminDb()
          .from("shop_conversations")
          .select("preview")
          .eq("shop_id", shop.id)
          .gte("started_at", since)
          .limit(40);
        const top = new Map<string, number>();
        for (const row of previews || []) {
          const key = (row.preview || "").trim();
          if (key.length < 4) continue;
          top.set(key, (top.get(key) || 0) + 1);
        }
        const lines = [...top.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([q, count]) => `- ${q} (${count})`);
        const setup = (shop.setup || {}) as SetupState;
        const revenueLine =
          (setup.sales_revenue_cents || 0) > 0
            ? `Attributed sales from chat: ${formatRevenue(setup.sales_revenue_cents || 0, setup.sales_currency || "$")} (${setup.sales_orders || 0} orders, ${setup.sales_carts || 0} add to carts)`
            : (setup.sales_cart_value_cents || 0) > 0
              ? `Chat add-to-cart value: ${formatRevenue(setup.sales_cart_value_cents || 0, setup.sales_currency || "$")} (${setup.sales_carts || 0} add to carts, ${setup.sales_clicks || 0} product clicks)`
              : null;
        const text = [
          `Weekly chatbot report for ${shop.name} (${botName(shop)})`,
          "",
          ...(revenueLine ? [revenueLine] : []),
          `Leads this week: ${leads}`,
          `Bookings this week: ${bookings}`,
          `Missed questions this week: ${missed}`,
          "",
          "Top questions:",
          ...(lines.length ? lines : ["- none yet"]),
          "",
          "Open the dashboard to add answers or confirm bookings.",
        ].join("\n");
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM,
            to: [shop.notify_email],
            subject: `${botName(shop)}’s week at ${shop.name}`,
            text,
          }),
        });
        if (!response.ok) {
          await releaseCron(job, bucket);
          continue;
        }
        sent++;
      }
      if (data.length < 40) break;
    }
    return Response.json({ ok: true, sent });
  } catch (error) {
    return failure(error);
  }
}
