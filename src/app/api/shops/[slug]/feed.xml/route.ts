import { getShop } from "@/lib/store";
import { productFeedXml } from "@/lib/ai-visibility";

/** Public Google Merchant Center RSS 2.0 XML product feed from the shop's own product data. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShop(slug);
  if (!shop || !shop.owner_id || shop.paused) return new Response("Not found", { status: 404 });
  const xml = productFeedXml(shop, shop.catalog || []);
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
