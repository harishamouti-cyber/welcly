import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { shopOrigins } from "@/lib/origins";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params,
    shop = await getShop(slug);
  if (!shop) return Response.json({ error: "Not found" }, { status: 404 });
  const origin = new URL(req.url).searchParams.get("origin");
  const allowed = [new URL(appUrl).origin, ...shopOrigins(shop.site_url)];
  if (!origin || !allowed.includes(origin))
    return Response.json({ error: "Origin not enabled" }, { status: 403 });
  return Response.json(
    { name: shop.name },
    {
      headers: {
        "Access-Control-Allow-Origin": origin,
        Vary: "Origin",
        "Cache-Control": "no-store",
      },
    },
  );
}
