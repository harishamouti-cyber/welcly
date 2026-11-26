import { configuredProviders } from "@/lib/providers";
import { hasAuth, hasDatabase } from "@/lib/config";

export const runtime = "nodejs";

/** Liveness. Reports which providers are configured, never their keys. */
export async function GET() {
  return Response.json(
    {
      ok: true,
      database: hasDatabase,
      auth: hasAuth,
      providers: configuredProviders(),
      billing: process.env.BILLING_PROVIDER || "lemon",
      email: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
