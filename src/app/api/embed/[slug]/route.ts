import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { isPro } from "@/lib/types";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params,
    shop = await getShop(slug);
  if (!shop) return Response.json({ error: "Not found" }, { status: 404 });
  const origin = new URL(req.url).searchParams.get("origin");
  const allowed = [new URL(appUrl).origin, new URL(shop.site_url).origin];
  if (!origin || !allowed.includes(origin))
    return Response.json({ error: "Origin not enabled" }, { status: 403 });
  return Response.json(
    {
      name: shop.name,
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
