import { failure, HttpError } from "@/lib/security";
import { botName, type SetupState } from "@/lib/types";
import { claimCron, releaseCron } from "@/lib/cron-lock";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { attributedSince, formatRevenue } from "@/lib/revenue";
import { weeklyReport } from "@/lib/weekly-report";
import { groupQuestions } from "@/lib/group-questions";
import { getPages } from "@/lib/store";
import { answeredByOwner } from "@/lib/faq";
import { appUrl } from "@/lib/config";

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

/** Monday email: questions answered, time saved, leads, what the site is missing, sales from chat. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
    if (!hasDatabase || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
      return Response.json({ ok: true, sent: 0, note: "email not configured" });
    const sinceMs = Date.now() - 7 * 86400000;
    const since = new Date(sinceMs).toISOString();
    const bucket = weekBucket();
    let sent = 0;
    for (let from = 0; from < 2000; from += 40) {
      const { data, error } = await adminDb()
        .from("shops")
        .select("id,slug,name,notify_email,bot_name,setup")
        .not("notify_email", "is", null)
        .order("created_at")
        .range(from, from + 39);
      if (error) throw new Error(error.message);
      if (!data?.length) break;
      for (const shop of data) {
        if (!shop.notify_email) continue;
        const [questions, missed, leads, bookings] = await Promise.all([
          countSince("messages", shop.id, since, { role: "user" }),
          countSince("messages", shop.id, since, { role: "user", unknown: true }),
          countSince("leads", shop.id, since),
          countSince("bookings", shop.id, since),
        ]);
        if (!questions && !leads && !bookings) continue;
        const job = `report:${shop.id}`;
        const claimed = await claimCron(job, bucket);
        if (!claimed) continue;
        const [{ data: asked }, { data: unanswered }, { count: handoffs }] = await Promise.all([
          adminDb()
            .from("messages")
            .select("id,content,created_at")
            .eq("shop_id", shop.id)
            .eq("role", "user")
            .gte("created_at", since)
            .order("created_at", { ascending: false })
            .limit(300),
          adminDb()
            .from("messages")
            .select("id,content,created_at")
            .eq("shop_id", shop.id)
            .eq("role", "user")
            .eq("unknown", true)
            .gte("created_at", since)
            .order("created_at", { ascending: false })
            .limit(200),
          adminDb()
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("shop_id", shop.id)
            .eq("kind", "handoff")
            .gte("created_at", since),
        ]);
        // Questions the owner has already answered are not news: leave them out of the email.
        const pages = await getPages(shop.id).catch(() => []);
        const stillMissing = (unanswered || []).filter(
          (r) => !answeredByOwner(String(r.content || ""), pages),
        );
        const top = (rows: { id: unknown; content: unknown; created_at: unknown }[] | null) =>
          groupQuestions(
            (rows || [])
              .map((r) => ({ id: String(r.id), content: String(r.content || "").trim(), created_at: String(r.created_at) }))
              .filter((r) => r.content.length >= 4),
          ).map((g) => ({ question: g.question.slice(0, 140), count: g.count }));
        const setup = (shop.setup || {}) as SetupState;
        const sales = attributedSince(setup, sinceMs);
        const report = weeklyReport({
          shopName: shop.name,
          botName: botName(shop),
          dashboardUrl: `${appUrl}/dashboard/${shop.slug}`,
          questions,
          missed,
          openMissed: stillMissing.length,
          leads,
          bookings,
          handoffs: handoffs || 0,
          topQuestions: top(asked),
          topMissed: top(stillMissing),
          sales: sales.orders
            ? { orders: sales.orders, revenue: formatRevenue(sales.cents, setup.sales_currency || "$") }
            : null,
        });
        if (!report) {
          await releaseCron(job, bucket);
          continue;
        }
        const replyTo = (process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || "").trim();
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM,
            ...(replyTo ? { reply_to: replyTo } : {}),
            to: [shop.notify_email],
            subject: report.subject,
            text: report.text,
            html: report.html,
          }),
          signal: AbortSignal.timeout(10000),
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
