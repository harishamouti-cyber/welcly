import { failure, HttpError } from "@/lib/security";
import { hasDatabase } from "@/lib/config";
import { claimCron, releaseCron } from "@/lib/cron-lock";
import { adminDb } from "@/lib/supabase";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";

/** First run each calendar month zeroes message counters. Later runs no-op. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
    const period = new Date().toISOString().slice(0, 7);
    const claimed = await claimCron("usage-reset", period);
    if (!claimed) return Response.json({ ok: true, reset: 0, skipped: true });
    if (!hasDatabase) return Response.json({ ok: true, reset: 0, note: "local mode" });

    const { data, error } = await adminDb()
      .from("shops")
      .update({ message_count: 0, message_period: period })
      .neq("message_period", period)
      .select("id");
    if (error) {
      await releaseCron("usage-reset", period);
      throw new Error(error.message);
    }
    logEvent("cron", { job: "usage-reset", reset: data?.length || 0 });
    return Response.json({ ok: true, reset: data?.length || 0 });
  } catch (error) {
    return failure(error);
  }
}
