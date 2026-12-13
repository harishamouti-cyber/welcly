import { getPages, getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { llmsTxt } from "@/lib/ai-visibility";
import { sharedCache, weakEtag } from "@/lib/rate-limit";

/** Public llms.txt for a shop, cached in L1/L2 + CDN with ETag 304. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cached = await sharedCache(`llms:${slug}`, 300, async () => {
    const shop = await getShop(slug);
    if (!shop || !shop.owner_id || shop.paused) return null;
    const qaPage = shop.setup?.public_qa
      ? `\n## Questions shoppers asked\n\n- [Questions shoppers asked ${shop.name}](${appUrl}/a/${slug}/questions)\n`
      : "";
    const body = llmsTxt(shop, await getPages(shop.id), shop.catalog || []) + qaPage;
    return { body, etag: weakEtag(body) };
  });
  if (!cached) return new Response("Not found", { status: 404 });
  const headers = {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400",
    ETag: cached.etag,
  };
  if (req.headers.get("if-none-match") === cached.etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(cached.body, { status: 200, headers });
}
