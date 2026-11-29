import { failure, HttpError } from "@/lib/security";
import { hasDatabase } from "@/lib/config";
import { adminDb } from "@/lib/supabase";

export const runtime = "nodejs";

/** Lightweight DB keep-alive ping to prevent Supabase Free Plan inactivity pauses. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`) {
      throw new HttpError(401, "Unauthorized");
    }
    if (!hasDatabase) return Response.json({ ok: true, mode: "local" });
    const t0 = Date.now();
    const { error } = await adminDb().from("shops").select("id").limit(1);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true, latency_ms: Date.now() - t0 });
  } catch (error) {
    return failure(error);
  }
}
