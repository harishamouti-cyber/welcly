import { failure, HttpError } from "@/lib/security";
import { adminDb } from "@/lib/supabase";
import { appUrl, hasDatabase } from "@/lib/config";
import { getPages, getShop } from "@/lib/store";
import { listTests } from "@/lib/answer-tests";
import { markSetup, setupSteps } from "@/lib/setup";
import { dueDay, onboardingEmail } from "@/lib/onboarding";

export const runtime = "nodejs";
export const maxDuration = 60;

async function count(table: "messages" | "leads", shopId: string, since: string, unknown?: boolean) {
  let q = adminDb().from(table).select("id", { count: "exact", head: true }).eq("shop_id", shopId).gte("created_at", since);
  if (table === "messages") q = q.eq("role", "user");
  if (unknown !== undefined) q = q.eq("unknown", unknown);
  const { count: n, error } = await q;
  if (error) throw new Error(error.message);
  return n || 0;
}

/** Daily: send each new owner the welcome email that is due today, once. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || (req.headers.get("authorization") || "") !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
    if (!hasDatabase || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
      return Response.json({ ok: true, sent: 0, note: "email not configured" });

    const since = new Date(Date.now() - 9 * 86400000).toISOString();
    const { data, error } = await adminDb()
      .from("shops")
      .select("slug")
      .not("owner_id", "is", null)
      .not("notify_email", "is", null)
      .gte("created_at", since)
      .limit(500);
    if (error) throw new Error(error.message);

    let sent = 0;
    for (const row of data || []) {
      const shop = await getShop(row.slug);
      if (!shop?.notify_email) continue;
      const day = dueDay(shop.created_at, shop.setup?.onboarding_sent);
      if (day === null) continue;
      const [pages, tests] = await Promise.all([getPages(shop.id), listTests(shop.id)]);
      const week = new Date(Date.now() - 7 * 86400000).toISOString();
      const stats =
        day === 7
          ? {
              messages: await count("messages", shop.id, week),
              leads: await count("leads", shop.id, week),
              missed: await count("messages", shop.id, week, true),
            }
          : { messages: 0, leads: 0, missed: 0 };
      const mail = onboardingEmail(day, shop, setupSteps(shop, pages, tests), stats, appUrl);
      const record = [shop.setup?.onboarding_sent, String(day)].filter(Boolean).join(",");
      if (mail) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          signal: AbortSignal.timeout(8000),
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `${shop.id}-onboarding-${day}`,
          },
          body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [shop.notify_email], subject: mail.subject, text: mail.text }),
        });
        if (!res.ok) continue;
        sent++;
      }
      // Skipped emails (already done) are recorded too, so they are never sent late.
      await markSetup(shop, { onboarding_sent: record });
    }
    return Response.json({ ok: true, sent });
  } catch (error) {
    return failure(error);
  }
}
