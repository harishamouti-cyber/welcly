import { z } from "zod";
import { getShop } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { body, failure, HttpError, requireOwner, sameOrigin, shopOrigins } from "@/lib/security";
import {
  approvedFor,
  buildFaqJsonLd,
  listProductQa,
  productPath,
  updateProductQa,
} from "@/lib/product-qa";
import { invalidateSharedCache, sharedCache, weakEtag } from "@/lib/rate-limit";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ slug: string }> };

/**
 * Public: approved questions + FAQPage JSON-LD for one product page (?url=…), for the shop's own site only.
 * Cached in L1/L2 (60s) + HTTP ETag/304 + CDN s-maxage=300 for sub-millisecond repeat product views.
 * Owner (?all=1): every saved question, to approve or hide.
 */
export async function GET(req: Request, ctx: Ctx) {
  try {
    const { slug } = await ctx.params;
    const url = new URL(req.url);
    if (url.searchParams.get("all") === "1") {
      const shop = await getShop(slug);
      if (!shop) throw new HttpError(404, "Not found.");
      await requireOwner(shop);
      return Response.json(
        { items: await listProductQa(shop.id) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const shopMeta = await sharedCache(
      `pqa-shop:${slug}`,
      30,
      async () => {
        const shop = await getShop(slug);
        if (!shop) return null;
        return {
          id: shop.id,
          allowed: [...shopOrigins(shop, [appUrl])],
        };
      },
    );
    if (!shopMeta) throw new HttpError(404, "Not found.");

    const origin = req.headers.get("origin") || "";
    const page = url.searchParams.get("url") || "";
    let pageOrigin = "";
    try {
      pageOrigin = new URL(page).origin;
    } catch {
      throw new HttpError(400, "Give the product page address.");
    }
    if (
      !shopMeta.allowed.includes(pageOrigin) ||
      (origin && !shopMeta.allowed.includes(origin))
    ) {
      throw new HttpError(403, "Not enabled for this site.");
    }

    const pathKey = productPath(page);
    const cached = await sharedCache(
      `pqa:${shopMeta.id}:${pathKey}`,
      60,
      async () => {
        const items = await approvedFor(shopMeta.id, page);
        const faq_json_ld = buildFaqJsonLd(items);
        const json = JSON.stringify({ items, faq_json_ld });
        return { json, etag: weakEtag(json) };
      },
    );

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin || pageOrigin,
      Vary: "Origin",
      ETag: cached.etag,
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
    };
    if (req.headers.get("if-none-match") === cached.etag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(cached.json, { status: 200, headers });
  } catch (error) {
    return failure(error);
  }
}

/** Owner: approve, hide, or edit the answer shown (immediately invalidates product-qa cache). */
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
    invalidateSharedCache(`pqa:${shop.id}:`);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
