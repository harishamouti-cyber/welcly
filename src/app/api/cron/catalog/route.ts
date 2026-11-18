import { failure, HttpError } from "@/lib/security";
import { DEMO_SITE_URL } from "@/lib/demo";
import { adminDb } from "@/lib/supabase";
import { hasDatabase, appUrl } from "@/lib/config";
import { updateShop } from "@/lib/store";
import { randomBytes } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Daily job: refresh product catalogs, and re-crawl shops with
 * resync_interval daily/weekly when due.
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
      .select(
        "id,slug,site_url,brand_locked,brand_color,logo_url,brand_font,resync_interval,catalog_fetched_at,created_at,excluded_paths",
      )
      .not("site_url", "eq", DEMO_SITE_URL)
      .order("catalog_fetched_at", { ascending: true, nullsFirst: true })
      .limit(30);
    if (error) throw new Error(error.message);

    const { refreshCatalog } = await import("@/lib/crawl/runner");
    let refreshed = 0;
    let resynced = 0;
    const now = Date.now();

    for (const shop of data || []) {
      try {
        const { catalog, brand } = await refreshCatalog(shop.site_url);
        await updateShop(shop.id, {
          catalog,
          catalog_fetched_at: new Date().toISOString(),
          last_synced_at: new Date().toISOString(),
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

      const interval = shop.resync_interval || "off";
      if (interval === "off") continue;
      const last = Date.parse(shop.catalog_fetched_at || shop.created_at);
      const dueMs = interval === "daily" ? 86400000 : 7 * 86400000;
      if (Number.isFinite(last) && now - last < dueMs * 0.9) continue;

      try {
        const crawlToken = randomBytes(24).toString("hex");
        await updateShop(shop.id, { crawl_token: crawlToken });
        await fetch(`${appUrl}/api/shops/${shop.slug}/resync`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: appUrl,
            // Cron uses ownerless path via token? Resync requires owner.
            // Trigger seed inline instead:
          },
          body: "{}",
        }).catch(() => undefined);

        // Owner-auth resync may 403 from cron; run seed directly.
        const { seedCrawl } = await import("@/lib/crawl/runner");
        const { replacePages } = await import("@/lib/store");
        const result = await seedCrawl(shop.site_url, shop.id, shop.excluded_paths || []);
        await replacePages(shop.id, result.url, result.pages);
        await updateShop(shop.id, {
          crawl_status: result.finished ? "ready" : "running",
          crawl_pages_done: result.done,
          crawl_pages_total: result.total,
          crawl_queue: result.queue,
          crawl_token: crawlToken,
          crawl_error: null,
          last_synced_at: new Date().toISOString(),
        });
        if (!result.finished) {
          await fetch(`${appUrl}/api/shops/${shop.slug}/crawl`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: appUrl,
            },
            body: JSON.stringify({ token: crawlToken }),
          }).catch(() => undefined);
        }
        resynced++;
      } catch (error) {
        console.error("Welcly resync cron failed for", shop.slug, error);
      }
    }
    return Response.json({ ok: true, refreshed, resynced });
  } catch (error) {
    return failure(error);
  }
}
