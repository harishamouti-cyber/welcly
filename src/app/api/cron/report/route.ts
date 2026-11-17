import { failure, HttpError } from "@/lib/security";
import { claimCron } from "@/lib/cron-lock";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { getLeads } from "@/lib/store";
import { listBookings } from "@/lib/booking";
import { unansweredQuestions, conversationStats } from "@/lib/feature-store";

export const runtime = "nodejs";
export const maxDuration = 60;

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
    const { data, error } = await adminDb()
      .from("shops")
      .select("id,slug,name,notify_email,site_url")
      .not("notify_email", "is", null)
      .limit(40);
    if (error) throw new Error(error.message);

    let sent = 0;
    for (const shop of data || []) {
      if (!shop.notify_email) continue;
      const [leads, bookings, missed, stats] = await Promise.all([
        getLeads(shop.id),
        listBookings(shop.id),
        unansweredQuestions(shop.id),
        conversationStats(shop.id),
      ]);
      const weekLeads = leads.filter((lead) => lead.created_at >= since);
      const weekBookings = bookings.filter((item) => item.created_at >= since);
      const weekMissed = missed.filter((item) => item.created_at >= since);
      if (!weekLeads.length && !weekBookings.length && !weekMissed.length) continue;
      const week = since.slice(0, 10);
      const claimed = await claimCron(`report:${shop.id}`, week);
      if (!claimed) continue;
      const text = [
        `Weekly report for ${shop.name}`,
        "",
        `Chats on record: ${stats.total}`,
        `Leads this week: ${weekLeads.length}`,
        `Bookings this week: ${weekBookings.length}`,
        `Missed questions this week: ${weekMissed.length}`,
        "",
        "Top questions:",
        ...(stats.top.slice(0, 5).map((item) => `- ${item.question} (${item.count})`) || ["- none yet"]),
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
          subject: `Mae’s week at ${shop.name}`,
          text,
        }),
      });
      if (response.ok) sent++;
    }
    return Response.json({ ok: true, sent });
  } catch (error) {
    return failure(error);
  }
}
