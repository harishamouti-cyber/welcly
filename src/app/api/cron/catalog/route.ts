import { failure, HttpError } from "@/lib/security";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { updateShop } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Daily catalog refresh for shops with a stored crawl token / active catalog.
 * Secured with CRON_SECRET (Vercel Cron Authorization header).
 */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
    if (!hasDatabase)
      return Response.json({ ok: true, refreshed: 0, note: "local mode" });

    const { data, error } = await adminDb()
      .from("shops")
      .select("id,slug,site_url,brand_locked,brand_color,logo_url,brand_font")
      .not("site_url", "eq", "https://stillroom.example")
      .order("catalog_fetched_at", { ascending: true, nullsFirst: true })
      .limit(20);
    if (error) throw new Error(error.message);

    const { refreshCatalog } = await import("@/lib/crawl/runner");
    let refreshed = 0;
    for (const shop of data || []) {
      try {
        const { catalog, brand } = await refreshCatalog(shop.site_url);
        await updateShop(shop.id, {
          catalog,
          catalog_fetched_at: new Date().toISOString(),
          ...(!shop.brand_locked
            ? {
                logo_url: brand.logo_url || shop.logo_url || null,
                brand_font: brand.brand_font || shop.brand_font || null,
                brand_color: brand.brand_color || shop.brand_color,
              }
            : {}),
        });
        refreshed++;
      } catch (error) {
        console.error("Welcly catalog cron failed for", shop.slug, error);
      }
    }
    return Response.json({ ok: true, refreshed });
  } catch (error) {
    return failure(error);
  }
}
