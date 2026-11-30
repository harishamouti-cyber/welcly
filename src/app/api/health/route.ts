import { configuredProviders } from "@/lib/providers";
import { hasAuth, hasDatabase } from "@/lib/config";
import { adminDb } from "@/lib/supabase";
import { shopifyOAuthConfigured } from "@/lib/shopify-oauth";

export const runtime = "nodejs";

/** Liveness & readiness probe. Reports provider/DB health, never secrets. */
export async function GET() {
  let databaseOk = !hasDatabase;
  let databaseLatencyMs: number | null = null;
  if (hasDatabase) {
    const t0 = Date.now();
    try {
      const { error } = await adminDb().from("shops").select("id").limit(1);
      databaseOk = !error;
      databaseLatencyMs = Date.now() - t0;
    } catch {
      databaseOk = false;
      databaseLatencyMs = Date.now() - t0;
    }
  }
  const ok = databaseOk;
  return Response.json(
    {
      ok,
      database: hasDatabase,
      database_ok: databaseOk,
      database_latency_ms: databaseLatencyMs,
      auth: hasAuth,
      providers: configuredProviders(),
      shopify_oauth: shopifyOAuthConfigured(),
      shopify_gdpr_webhooks: true,
      billing: process.env.BILLING_PROVIDER || "lemon",
      plans: ["draft", "pro", "growth", "scale"],
      email: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
      keepalive: Boolean(process.env.CRON_SECRET),
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
