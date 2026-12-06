import { getPages, getShop } from "@/lib/store";
import { llmsTxt } from "@/lib/ai-visibility";

/** Public llms.txt for a shop, built from the pages Welcly read on its public website. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShop(slug);
  if (!shop || !shop.owner_id || shop.paused) return new Response("Not found", { status: 404 });
  const body = llmsTxt(shop, await getPages(shop.id), shop.catalog || []);
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" },
  });
}
