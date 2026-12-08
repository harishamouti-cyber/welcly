import { configuredProviders } from "@/lib/providers";
import { hasAuth, hasDatabase } from "@/lib/config";
import { shopifyOAuthConfigured } from "@/lib/shopify-oauth";
import { runHealthChecks } from "@/lib/health";
import { configuredEmailProviders, emailConfigured } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Liveness and readiness probe for the uptime monitor: 200 when chatbots can answer, 503 when
 * something they need is down. Reports what is configured, never secrets.
 */
export async function GET() {
  const result = await runHealthChecks();
  const database = result.checks.find((c) => c.name === "Database");
  return Response.json(
    {
      ok: result.ok,
      checks: result.checks,
      at: result.at,
      database: hasDatabase,
      database_ok: Boolean(database?.ok),
      database_latency_ms: hasDatabase ? (database?.ms ?? null) : null,
      auth: hasAuth,
      providers: configuredProviders(),
      shopify_oauth: shopifyOAuthConfigured(),
      shopify_gdpr_webhooks: true,
      billing: process.env.BILLING_PROVIDER || "lemon",
      plans: ["draft", "pro", "growth", "scale"],
      email: emailConfigured(),
      email_providers: configuredEmailProviders(),
      keepalive: Boolean(process.env.CRON_SECRET),
      alerts: Boolean(process.env.OPS_ALERT_WEBHOOK_URL || process.env.OPS_ALERT_EMAIL),
    },
    { status: result.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
