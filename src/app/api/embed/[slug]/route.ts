import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { shopOrigins } from "@/lib/security";
import { botName, isPro } from "@/lib/types";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params,
    shop = await getShop(slug);
  if (!shop) return Response.json({ error: "Not found" }, { status: 404 });
  const origin = new URL(req.url).searchParams.get("origin");
  const allowed = shopOrigins(shop, [appUrl]);
  if (!origin || !allowed.has(origin))
    return Response.json({ error: "Origin not enabled" }, { status: 403 });
  return Response.json(
    {
      name: shop.name,
      bot_name: botName(shop),
      brand_color: shop.brand_color,
      logo_url: shop.logo_url || null,
      launcher_position: shop.launcher_position || "right",
      show_powered_by: isPro(shop) ? shop.show_powered_by !== false : true,
      greeting: shop.greeting,
    },
    {
      headers: {
        "Access-Control-Allow-Origin": origin,
        Vary: "Origin",
        "Cache-Control": "no-store",
      },
    },
  );
}
