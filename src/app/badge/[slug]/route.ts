import { getShop } from "@/lib/store";
import { sharedCache } from "@/lib/rate-limit";
import { badgeSvg, badgeText } from "@/lib/badge";

export const runtime = "nodejs";

/**
 * Public trust badge a shop can put on its site: GET /badge/<chatbot>?theme=dark.
 * Shows the latest automatic check, and only claims numbers when nothing was made up.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const theme = new URL(req.url).searchParams.get("theme") === "dark" ? "dark" : "light";
  const headers = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    "Access-Control-Allow-Origin": "*",
  };
  if (!/^[a-z0-9-]{1,90}$/.test(slug)) return new Response("Not found", { status: 404 });
  const shop = await sharedCache(`chat-shop:${slug}`, 30, () => getShop(slug)).catch(() => null);
  if (!shop) return new Response("Not found", { status: 404 });
  return new Response(badgeSvg(badgeText(shop.setup?.trust_report), theme), { headers });
}
