import { recordAudit } from "@/lib/audit";
import { z } from "zod";
import { getPages, getShop, removePage, updateShop } from "@/lib/store";
import { forgetPages } from "@/lib/warm";
import { body, failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/** Exclude one page: it leaves the answers now and is skipped on every later read. */
export async function DELETE(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await limited(req, `pages:${shop.id}`, 120, 3600);
    const { id } = await body(req, z.object({ id: z.string().min(1).max(200) }));
    const page = (await getPages(shop.id)).find((p) => p.id === id);
    if (!page) throw new HttpError(404, "That page is not in this chatbot.");
    const path = new URL(page.url, shop.site_url).pathname || "/";
    const excluded = shop.excluded_paths || [];
    if (path !== "/" && !excluded.includes(path) && excluded.length < 100)
      await updateShop(shop.id, { excluded_paths: [...excluded, path] });
    await removePage(shop.id, page.id);
    forgetPages(shop.id);
    await recordAudit(shop, "page.removed", { path });
    return Response.json({ ok: true, excluded: path });
  } catch (error) {
    return failure(error);
  }
}
