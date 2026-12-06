import { getShop } from "@/lib/store";
import { productFeed } from "@/lib/ai-visibility";

/** Public product feed for AI shopping agents, from the shop's own product data. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShop(slug);
  if (!shop || !shop.owner_id || shop.paused) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(
    { seller: shop.name, site: shop.site_url, products: productFeed(shop, shop.catalog || []) },
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*" } },
  );
}
