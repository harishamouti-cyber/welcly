import type { Instrumentation } from "next";

/**
 * Every unexpected server error (pages, API routes, server actions, the proxy) is reported once:
 * logged, sent as an ops alert, and to Sentry/GlitchTip when SENTRY_DSN is set. See error-report.ts.
 * Expected control flow (not found, redirects) is not an error and is skipped.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const e = err instanceof Error ? err : new Error(String(err));
  const digest = (err as { digest?: string } | null)?.digest;
  if (typeof digest === "string" && /^NEXT_(NOT_FOUND|REDIRECT|HTTP_ERROR_FALLBACK)/.test(digest)) return;
  const { reportError } = await import("./lib/error-report");
  await reportError({
    source: "server",
    name: e.name,
    message: e.message,
    stack: e.stack,
    path: request.path,
    route: `${context.routeType} ${context.routePath}`,
    digest,
  }).catch(() => {});
};
