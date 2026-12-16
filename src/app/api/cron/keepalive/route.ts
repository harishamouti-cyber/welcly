import { failure, HttpError } from "@/lib/security";
import { hasDatabase } from "@/lib/config";
import { adminDb } from "@/lib/supabase";

import { completeChat } from "@/lib/providers";
import { hasChatModel } from "@/lib/models";
import { modelKilled } from "@/lib/spend";

export const runtime = "nodejs";
export const maxDuration = 30;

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
    const latency_ms = Date.now() - t0;
    // One tiny model call a day, so a dead key or a removed free model alerts the owner even on
    // a day with no shoppers (completeChat sends the alert when every provider fails).
    let model: string = "off";
    if (hasChatModel() && !modelKilled()) {
      const m0 = Date.now();
      const reply = await completeChat({
        tier: "light",
        maxTokens: 5,
        noThinking: true,
        messages: [{ role: "user", content: "Reply with the word OK." }],
      });
      model = reply ? `ok ${Date.now() - m0}ms` : "failed";
    }
    return Response.json({ ok: true, latency_ms, model });
  } catch (error) {
    return failure(error);
  }
}
