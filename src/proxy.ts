import { NextRequest, NextResponse } from "next/server";
import { getShop } from "@/lib/store";
import { shopOrigins } from "@/lib/security";
import { createServerClient } from "@supabase/ssr";

const cspCache = new Map<string, { value: string; until: number }>();

async function frameAncestorsFor(slug: string): Promise<string> {
  if (!slug) return "'self'";
  const now = Date.now();
  const hit = cspCache.get(slug);
  if (hit && hit.until > now) return hit.value;
  let ancestors = "'self'";
  try {
    const shop = await getShop(slug);
    if (shop) {
      const origins = shopOrigins(shop);
      if (origins.size) ancestors += ` ${[...origins].join(" ")}`;
    }
  } catch {
    /* Fail closed to same-origin framing. */
    return "'self'";
  }
  cspCache.set(slug, { value: ancestors, until: now + 30_000 });
  if (cspCache.size > 500) {
    const first = cspCache.keys().next().value;
    if (first) cspCache.delete(first);
  }
  return ancestors;
}

export async function proxy(req: NextRequest) {
  // Magic links that land on /?code=… (Site URL fallback) → auth callback.
  if (
    req.nextUrl.pathname === "/" &&
    (req.nextUrl.searchParams.has("code") ||
      req.nextUrl.searchParams.has("token_hash"))
  ) {
    const target = req.nextUrl.clone();
    target.pathname = "/auth/callback";
    if (!target.searchParams.get("next")) {
      target.searchParams.set("next", "/dashboard");
    }
    return NextResponse.redirect(target);
  }

  let response = NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/dashboard")) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      const client = createServerClient(url, key, {
        cookies: {
          getAll: () => req.cookies.getAll(),
          setAll: (items) => {
            items.forEach(({ name, value }) => req.cookies.set(name, value));
            response = NextResponse.next({ request: req });
            items.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
          },
        },
      });
      await client.auth.getUser();
    }
    return response;
  }
  const slug = req.nextUrl.pathname.split("/")[2];
  const ancestors = await frameAncestorsFor(slug);
  response.headers.set(
    "Content-Security-Policy",
    `frame-ancestors ${ancestors}`,
  );
  return response;
}
export const config = {
  matcher: ["/", "/a/:path*", "/dashboard/:path*"],
};
