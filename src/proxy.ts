import { NextRequest, NextResponse } from "next/server";
import { getShop } from "@/lib/store";
import { shopOrigins } from "@/lib/origins";
import { createServerClient } from "@supabase/ssr";
export async function proxy(req: NextRequest) {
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
  let ancestors = "'self'";
  try {
    const shop = slug ? await getShop(slug) : null;
    if (shop) ancestors += ` ${shopOrigins(shop.site_url).join(" ")}`;
  } catch {
    /* Fail closed to same-origin framing. */
  }
  response.headers.set(
    "Content-Security-Policy",
    `frame-ancestors ${ancestors}`,
  );
  return response;
}
export const config = { matcher: ["/a/:path*", "/dashboard/:path*"] };
