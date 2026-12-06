/**
 * Error reporting without an SDK. Every unexpected error on the server (onRequestError in
 * src/instrumentation.ts) and in a visitor's browser (/api/client-error) is:
 *   1. logged as one JSON line ("error" event, visible in the host's logs),
 *   2. sent as an ops alert (OPS_ALERT_WEBHOOK_URL / OPS_ALERT_EMAIL, throttled per error),
 *   3. sent to Sentry or GlitchTip when SENTRY_DSN is set (their free plans accept this format).
 * Messages are trimmed and query strings dropped, so no visitor emails or tokens are sent.
 */
import { logEvent, sendOpsAlert } from "./log";

export type ErrorReport = {
  source: "server" | "browser";
  message: string;
  name?: string;
  stack?: string;
  path?: string;
  route?: string;
  digest?: string;
};

/** "/a/shop?email=x" → "/a/shop"; a full URL keeps only its path. */
export function cleanPath(path?: string) {
  if (!path) return undefined;
  try {
    return new URL(path, "https://x.invalid").pathname.slice(0, 200);
  } catch {
    return path.split(/[?#]/)[0].slice(0, 200);
  }
}

/** Emails, long numbers and tokens never leave the server inside an error message. */
export function scrub(text = "") {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/\b(?:sk|pk|rk|whsec|eyJ)[\w-]{12,}\b/g, "[token]")
    .replace(/\b\d{9,}\b/g, "[number]")
    .slice(0, 2000);
}

/** Same error, same key: alerts are throttled per key, so a loop sends one message, not a thousand. */
export function errorKey(r: Pick<ErrorReport, "source" | "message" | "route" | "path">) {
  const where = r.route || r.path || "";
  return `error:${r.source}:${where}:${r.message.slice(0, 80)}`;
}

type Dsn = { endpoint: string; key: string };

/** https://KEY@host/PROJECT → the envelope endpoint Sentry and GlitchTip both accept. */
export function parseDsn(dsn?: string): Dsn | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+|\/+$/g, "");
    if (!u.username || !project || u.protocol !== "https:") return null;
    const base = `${u.protocol}//${u.host}`;
    return { endpoint: `${base}/api/${project}/envelope/`, key: u.username };
  } catch {
    return null;
  }
}

function eventId() {
  return crypto.randomUUID().replace(/-/g, "");
}

/** One Sentry envelope: a header line, an item header line, and the event. */
export function envelope(r: ErrorReport, dsn: string, now = new Date()) {
  const id = eventId();
  const event = {
    event_id: id,
    timestamp: now.toISOString(),
    platform: r.source === "browser" ? "javascript" : "node",
    level: "error",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12),
    transaction: r.route || r.path,
    tags: { source: r.source, ...(r.route ? { route: r.route } : {}), ...(r.digest ? { digest: r.digest } : {}) },
    exception: { values: [{ type: r.name || "Error", value: r.message }] },
    extra: r.stack ? { stack: r.stack } : undefined,
    request: r.path ? { url: r.path } : undefined,
  };
  return [
    JSON.stringify({ event_id: id, sent_at: now.toISOString(), dsn }),
    JSON.stringify({ type: "event" }),
    JSON.stringify(event),
  ].join("\n");
}

export async function reportError(input: ErrorReport, fetchImpl: typeof fetch = fetch) {
  const r: ErrorReport = {
    ...input,
    message: scrub(input.message) || "Unknown error",
    stack: input.stack ? scrub(input.stack) : undefined,
    path: cleanPath(input.path),
  };
  logEvent("error", {
    source: r.source,
    name: r.name,
    message: r.message.slice(0, 300),
    path: r.path,
    route: r.route,
    digest: r.digest,
  });
  const sends: Promise<unknown>[] = [
    sendOpsAlert(errorKey(r), `${r.source === "browser" ? "Browser" : "Server"} error on ${r.route || r.path || "a page"}: ${r.message.slice(0, 160)}`, {
      digest: r.digest,
    }, fetchImpl),
  ];
  const raw = process.env.SENTRY_DSN?.trim();
  const dsn = parseDsn(raw);
  if (dsn && raw)
    sends.push(
      fetchImpl(`${dsn.endpoint}?sentry_key=${encodeURIComponent(dsn.key)}&sentry_version=7`, {
        method: "POST",
        headers: { "Content-Type": "application/x-sentry-envelope" },
        body: envelope(r, raw),
        signal: AbortSignal.timeout(4000),
      }).catch(() => null),
    );
  await Promise.all(sends);
}
