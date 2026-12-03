import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { authClient } from "./supabase";
import { appUrl } from "./config";
import { consumeLimit } from "./store";
import type { Shop } from "./types";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
/** Origins allowed to frame or load this shop’s widget. */
export function shopOrigins(
  shop: Pick<Shop, "site_url" | "allowed_domains">,
  extras: string[] = [],
) {
  const origins = new Set<string>();
  for (const raw of [shop.site_url, ...(shop.allowed_domains || []), ...extras]) {
    if (!raw) continue;
    try {
      origins.add(new URL(raw.includes("://") ? raw : `https://${raw}`).origin);
    } catch {
      /* skip a bad host */
    }
  }
  // The crawler stores the address the home page redirected to (often www.), while the owner
  // may paste the widget on the bare domain, or the reverse. Both belong to the same shop.
  try {
    const site = new URL(shop.site_url);
    const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : `www.${site.hostname}`;
    if (twin.includes(".") && !/^\d+(\.\d+){3}$/.test(site.hostname) && site.hostname !== "localhost") {
      const alt = new URL(site.origin);
      alt.hostname = twin;
      origins.add(alt.origin);
    }
  } catch {
    /* no site url */
  }
  return origins;
}

export const hash = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export function validClaim(token: string | undefined, stored: string | null) {
  if (!token || !stored) return false;
  const a = Buffer.from(hash(token));
  const b = Buffer.from(stored);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function ownerAccess(shop: Shop) {
  if (
    !shop.owner_id &&
    Date.now() - Date.parse(shop.created_at) < 7 * 86400000 &&
    validClaim(
      (await cookies()).get(`welcly-draft-${shop.id}`)?.value,
      shop.claim_hash,
    )
  )
    return true;
  const client = await authClient();
  if (!client) return false;
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return false;
  // Two-step login is on for this person but this sign-in has not given the code yet.
  if (await needsSecondStep(client)) return false;
  if (shop.owner_id === user.id) return true;
  // Team seats: invited members with matching email can access the counter.
  if (user.email) {
    try {
      const { memberShopIdsForEmail } = await import("./feature-store");
      const ids = await memberShopIdsForEmail(user.email);
      if (ids.includes(shop.id)) return true;
    } catch {
      /* ignore member lookup failures */
    }
  }
  return false;
}
/**
 * True when the signed-in person has two-step login turned on and this session has not passed
 * it yet (Supabase assurance level aal1 while aal2 is possible).
 */
export async function needsSecondStep(
  client?: Awaited<ReturnType<typeof authClient>>,
): Promise<boolean> {
  const c = client === undefined ? await authClient() : client;
  if (!c) return false;
  try {
    const { data, error } = await c.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) return false;
    return data.nextLevel === "aal2" && data.currentLevel !== "aal2";
  } catch {
    return false;
  }
}
export async function requireOwner(shop: Shop) {
  if (!(await ownerAccess(shop)))
    throw new HttpError(403, "Sign in with the email that owns this chatbot.");
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) throw new HttpError(403, "Please submit this form from Welcly.");
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(appUrl).origin);
  } catch {
    /* ignore bad app url */
  }
  try {
    allowed.add(new URL(req.url).origin);
  } catch {
    /* ignore */
  }
  // Preview / branch deploys share the same app with a different host.
  if (origin.endsWith(".vercel.app")) allowed.add(origin);
  if (!allowed.has(origin))
    throw new HttpError(403, "Please submit this form from Welcly.");
}
export async function limited(
  req: Request,
  key: string,
  count: number,
  seconds: number,
) {
  const ip = process.env.VERCEL
    ? (
        req.headers.get("x-vercel-forwarded-for") ||
        req.headers.get("x-forwarded-for") ||
        "unknown"
      )
        .split(",")[0]
        .trim()
    : "local";
  if (!(await consumeLimit(`${key}:${hash(ip)}`, count, seconds)))
    throw new HttpError(
      429,
      "A few too many requests. Please try again in a minute.",
    );
}
/** Reads a JSON body of at most `maxBytes` (16 KB unless a route needs more, like a photo). */
export async function body<T>(req: Request, schema: z.ZodType<T>, maxBytes = 16384): Promise<T> {
  if (!req.headers.get("content-type")?.includes("application/json"))
    throw new HttpError(415, "Please send a JSON request.");
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "Please fill out the form.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, "That request is too long.");
    }
    chunks.push(value);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Please check the form and try again.");
  }
  const result = schema.safeParse(data);
  if (!result.success)
    throw new HttpError(
      400,
      result.error.issues[0]?.message || "Please check the form.",
    );
  return result.data;
}
export function failure(error: unknown) {
  if (error instanceof HttpError)
    return Response.json({ error: error.message }, { status: error.status });
  const message =
    error instanceof Error ? error.message : "Unknown error";
  console.error("Welcly request failed:", message);
  // Pass through short, human messages (e.g. createShop / crawl) so the UI
  // can show a specific retry instead of a generic dark failure.
  const userFacing =
    message.length > 0 &&
    message.length < 220 &&
    !/null value|violates|postgres|supabase|ECONN|stack|at\s+\//i.test(
      message,
    );
  // Something actually broke (database, network, a crash), not a person's mistake: tell the
  // founder. One alert per kind of error every 10 minutes; emails are removed from the text.
  if (!userFacing) {
    const clean = message.replace(/[^\s@]+@[^\s@]+/g, "[email]").slice(0, 160);
    void import("./log").then(({ sendOpsAlert }) =>
      sendOpsAlert(`server-error:${clean.slice(0, 40)}`, `Server error: ${clean}`),
    );
  }
  return Response.json(
    {
      error: userFacing
        ? message
        : "We could not finish that just now. Please try again.",
    },
    { status: 503 },
  );
}
