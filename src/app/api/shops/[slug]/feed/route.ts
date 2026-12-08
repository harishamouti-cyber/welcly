import { getShop } from "@/lib/store";
import { productFeed } from "@/lib/ai-visibility";
import { sharedCache, weakEtag } from "@/lib/rate-limit";

/** Public product feed for AI shopping agents, cached in L1/L2 + CDN with ETag 304. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cached = await sharedCache(`feed:${slug}`, 300, async () => {
    const shop = await getShop(slug);
    if (!shop || !shop.owner_id || shop.paused) return null;
    const json = JSON.stringify({
      seller: shop.name,
      site: shop.site_url,
      products: productFeed(shop, shop.catalog || []),
    });
    return { json, etag: weakEtag(json) };
  });
  if (!cached) return Response.json({ error: "Not found" }, { status: 404 });
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400",
    "Access-Control-Allow-Origin": "*",
    ETag: cached.etag,
  };
  if (req.headers.get("if-none-match") === cached.etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(cached.json, { status: 200, headers });
}
