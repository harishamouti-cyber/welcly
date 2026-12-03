import { getShop } from "@/lib/store";
import { failure, HttpError, requireOwner } from "@/lib/security";
import { appUrl } from "@/lib/config";
import { wordpressPluginZip } from "@/lib/wordpress-plugin";

export const runtime = "nodejs";

/** Download this chatbot's WordPress plugin (a zip to upload in WordPress). Owner only. */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const zip = wordpressPluginZip({ baseUrl: appUrl, slug: shop.slug, shopName: shop.name });
    return new Response(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="welcly-chatbot.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
