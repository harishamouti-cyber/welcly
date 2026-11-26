import { PLAN_LIMITS } from "./plans";

function stripSlash(url: string) {
  return url.replace(/\/$/, "");
}

function isLocalhost(url: string) {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return /localhost|127\.0\.0\.1/i.test(url);
  }
}

/** Canonical app URL for embeds, sitemap, cron. Prefer SITE_URL, then APP_URL, then Vercel. */
export const appUrl = stripSlash(
  process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000"),
);

/**
 * Public origin for auth redirects (magic links). Never bake localhost into
 * a Vercel deploy — use the live request host / SITE_URL / VERCEL_URL.
 */
export function publicOrigin(req?: Request): string {
  const candidates: string[] = [];

  if (req) {
    try {
      candidates.push(new URL(req.url).origin);
    } catch {
      /* ignore */
    }
    const origin = req.headers.get("origin");
    if (origin) candidates.push(origin);
    const forwarded =
      req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto =
      req.headers.get("x-forwarded-proto") ||
      (forwarded?.includes("localhost") ? "http" : "https");
    if (forwarded) candidates.push(`${proto}://${forwarded.split(",")[0].trim()}`);
  }

  if (process.env.NEXT_PUBLIC_SITE_URL)
    candidates.push(process.env.NEXT_PUBLIC_SITE_URL);
  if (process.env.NEXT_PUBLIC_APP_URL)
    candidates.push(process.env.NEXT_PUBLIC_APP_URL);
  if (process.env.VERCEL_URL)
    candidates.push(`https://${process.env.VERCEL_URL}`);
  candidates.push(appUrl);
  candidates.push("http://localhost:3000");

  const onVercel = Boolean(process.env.VERCEL);
  for (const raw of candidates) {
    try {
      const origin = stripSlash(new URL(raw).origin);
      if (onVercel && isLocalhost(origin)) continue;
      return origin;
    } catch {
      /* keep looking */
    }
  }
  return stripSlash(appUrl);
}

/** Absolute auth callback URL for signInWithOtp emailRedirectTo. */
export function authRedirectTo(req: Request, next = "/dashboard") {
  const safe = /^\/dashboard(?:\/[a-z0-9-]+)?$/.test(next)
    ? next
    : "/dashboard";
  return `${publicOrigin(req)}/auth/callback?next=${encodeURIComponent(safe)}`;
}

export const hasDatabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
);
export const hasAuth = Boolean(
  hasDatabase && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
export const localMode =
  process.env.WELCLY_LOCAL_MODE === "true" ||
  process.env.NODE_ENV === "development";
/** Pro monthly messages. Plan limits live in ./plans. */
export const MESSAGE_CAP = PLAN_LIMITS.pro.messages;
export function requireStorage() {
  if (!hasDatabase && !localMode)
    throw new Error(
      "The chatbot service is not configured yet. Please try again later.",
    );
}
