import { z } from "zod";
import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { body, failure, HttpError, requireOwner, sameOrigin, shopOrigins } from "@/lib/security";
import { approvedFor, buildFaqJsonLd, listProductQa, updateProductQa } from "@/lib/product-qa";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ slug: string }> };

/**
 * Public: approved questions for one product page (?url=…), for the shop's own site only.
 * Owner (?all=1): every saved question, to approve or hide.
 */
export async function GET(req: Request, ctx: Ctx) {
  try {
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "Not found.");
    const url = new URL(req.url);
    if (url.searchParams.get("all") === "1") {
      await requireOwner(shop);
      return Response.json({ items: await listProductQa(shop.id) }, { headers: { "Cache-Control": "no-store" } });
    }
    const origin = req.headers.get("origin") || "";
    const page = url.searchParams.get("url") || "";
    let pageOrigin = "";
    try {
      pageOrigin = new URL(page).origin;
    } catch {
      throw new HttpError(400, "Give the product page address.");
    }
    const allowed = shopOrigins(shop, [appUrl]);
    if (!allowed.has(pageOrigin) || (origin && !allowed.has(origin))) throw new HttpError(403, "Not enabled for this site.");
    const items = await approvedFor(shop.id, page);
    return Response.json(
      { items, faq_json_ld: buildFaqJsonLd(items) },
      {
        headers: {
          "Access-Control-Allow-Origin": origin || pageOrigin,
          Vary: "Origin",
          "Cache-Control": "public, max-age=60, s-maxage=300",
        },
      },
    );
  } catch (error) {
    return failure(error);
  }
}

/** Owner: approve, hide, or edit the answer shown. */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "Not found.");
    await requireOwner(shop);
    const data = await body(
      req,
      z.object({
        id: z.string().uuid(),
        status: z.enum(["pending", "approved", "hidden"]).optional(),
        answer: z.string().trim().min(2).max(600).optional(),
      }),
    );
    await updateProductQa(shop.id, data.id, { status: data.status, answer: data.answer });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
