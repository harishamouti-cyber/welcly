import { failure, HttpError } from "@/lib/security";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { claimCron } from "@/lib/cron-lock";
import { getShop } from "@/lib/store";
import { warmAnswers } from "@/lib/answer-warm";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Every morning, every live shop's most-asked questions are answered again and kept in the
 * shared answer memory, so they come back in milliseconds, even after the answer prompt or the
 * model changed (which starts that memory afresh). Each shop once a day; a run that runs out
 * of time leaves the rest for the next run.
 */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
    if (!hasDatabase) return Response.json({ ok: true, warmed: 0, note: "no database" });
    const until = Date.now() + 50_000;
    const day = new Date().toISOString().slice(0, 10);
    const { data, error } = await adminDb()
      .from("shops")
      .select("slug")
      .not("owner_id", "is", null)
      .eq("crawl_status", "ready")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    let warmed = 0;
    let answers = 0;
    for (const row of data || []) {
      const left = until - Date.now();
      if (left < 5_000) break;
      if (!(await claimCron(`warm:${row.slug}`, day))) continue;
      const shop = await getShop(String(row.slug));
      if (!shop || shop.paused) continue;
      answers += await warmAnswers(shop, { deadlineMs: Math.min(15_000, left - 3_000) });
      warmed++;
    }
    return Response.json({ ok: true, warmed, answers });
  } catch (error) {
    return failure(error);
  }
}
