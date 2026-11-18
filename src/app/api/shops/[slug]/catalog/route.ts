import { z } from "zod";
import { DEMO_SITE_URL } from "@/lib/demo";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import { getShop, updateShop } from "@/lib/store";
import { catalogTextFromItems } from "@/lib/catalog";
import { replacePages, getPages } from "@/lib/store";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

/** On-demand product/service catalog refresh from the shop website. */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await body(req, z.object({}).optional().default({}));

    if (shop.site_url === DEMO_SITE_URL) {
      const { demoCatalog, demoBrand } = await import("@/lib/demo");
      await updateShop(shop.id, {
        catalog: demoCatalog,
        catalog_fetched_at: new Date().toISOString(),
        ...(!shop.brand_locked
          ? {
              logo_url: demoBrand.logo_url,
              brand_font: demoBrand.brand_font,
              brand_color: demoBrand.brand_color || shop.brand_color,
            }
          : {}),
      });
      return Response.json({
        ok: true,
        count: demoCatalog.length,
        fetched_at: new Date().toISOString(),
      });
    }

    const { refreshCatalog } = await import("@/lib/crawl/runner");
    const { catalog, brand } = await refreshCatalog(shop.site_url);
    const fetchedAt = new Date().toISOString();
    await updateShop(shop.id, {
      catalog,
      catalog_fetched_at: fetchedAt,
      ...(!shop.brand_locked
        ? {
            logo_url: brand.logo_url || shop.logo_url || null,
            brand_font: brand.brand_font || shop.brand_font || null,
            brand_color: brand.brand_color || shop.brand_color,
          }
        : {}),
    });

    // Keep the Products source page in sync for retrieval.
    if (catalog.some((item) => item.kind === "product")) {
      const pages = await getPages(shop.id);
      const others = pages.filter(
        (p) => !/\/products\.json$/i.test(p.url) && p.title !== "Products",
      );
      others.push({
        id: randomUUID(),
        shop_id: shop.id,
        url: new URL("/products.json", shop.site_url).href,
        title: "Products",
        text: catalogTextFromItems(catalog),
        fetched_at: fetchedAt,
      });
      await replacePages(shop.id, shop.site_url, others);
      try {
        const { indexPages } = await import("@/lib/crawl/index-pages");
        await indexPages(shop.id, others, "replace");
      } catch (error) {
        console.error("Welcly catalog reindex skipped:", error);
      }
    }

    return Response.json({
      ok: true,
      count: catalog.length,
      fetched_at: fetchedAt,
    });
  } catch (error) {
    return failure(error);
  }
}
