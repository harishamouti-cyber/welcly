import { reservedTestHost } from "@/lib/test-hosts";
import { failure, HttpError } from "@/lib/security";
import { DEMO_SITE_URL } from "@/lib/demo";
import { adminDb } from "@/lib/supabase";
import { hasDatabase, appUrl } from "@/lib/config";
import { getPages, getShop, updateShop } from "@/lib/store";
import { changeSummary, diffSite, type SiteChanges } from "@/lib/changes";
import { markSetup } from "@/lib/setup";
import { purgeOlderThan } from "@/lib/privacy";
import { emailConfigured, sendEmail } from "@/lib/email";
import type { CatalogItem } from "@/lib/types";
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
        "id,slug,site_url,brand_locked,brand_color,logo_url,brand_font,resync_interval,catalog_fetched_at,created_at,excluded_paths,catalog,setup",
      )
      .not("site_url", "eq", DEMO_SITE_URL)
      .order("catalog_fetched_at", { ascending: true, nullsFirst: true })
      .limit(60);
    if (error) throw new Error(error.message);

    const { refreshCatalog, seedCrawl } = await import("@/lib/crawl/runner");
    const { replacePages } = await import("@/lib/store");
    let refreshed = 0;
    let resynced = 0;
    const now = Date.now();
    const CATALOG_CONCURRENCY = 5;

    const processShop = async (shop: NonNullable<typeof data>[number]) => {
      const changes: SiteChanges = { prices: [], updated: [], added: [], removed: [] };
      let didRefresh = false;
      let didResync = false;
      try {
        const { catalog, brand } = await refreshCatalog(shop.site_url);
        changes.prices = diffSite(
          { pages: [], catalog: (shop.catalog || []) as CatalogItem[] },
          { pages: [], catalog, finished: false },
        ).prices;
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
        didRefresh = true;
      } catch (error) {
        console.error("Welcly catalog cron failed for", shop.slug, error);
      }

      const interval = shop.resync_interval || "off";
      if (interval === "off") {
        await reportChanges(shop.slug, changes);
        return { didRefresh, didResync };
      }
      const last = Date.parse(shop.catalog_fetched_at || shop.created_at);
      const dueMs = interval === "daily" ? 86400000 : 7 * 86400000;
      if (Number.isFinite(last) && now - last < dueMs * 0.9) {
        await reportChanges(shop.slug, changes);
        return { didRefresh, didResync };
      }

      try {
        const crawlToken = randomBytes(24).toString("hex");
        const oldPages = await getPages(shop.id);
        const prevPageMeta = (
          shop.setup as { page_meta?: Record<string, { etag?: string; last_modified?: string; lastmod?: string; hash?: string }> } | null
        )?.page_meta;
        const result = await seedCrawl(
          shop.site_url,
          shop.id,
          shop.excluded_paths || [],
          undefined,
          { existingPages: oldPages, prevPageMeta },
        );
        const pageChanges = diffSite(
          { pages: oldPages, catalog: [] },
          { pages: result.pages, catalog: [], finished: result.finished },
        );
        changes.updated = pageChanges.updated;
        changes.added = pageChanges.added;
        changes.removed = pageChanges.removed;
        const changedPages = result.changedPages ?? result.pages;
        const mutated =
          changedPages.length > 0 ||
          pageChanges.removed.length > 0 ||
          result.pages.length !== oldPages.length;
        if (mutated) {
          await replacePages(shop.id, result.url, result.pages);
          try {
            const { indexPages } = await import("@/lib/crawl/index-pages");
            const mode =
              pageChanges.removed.length > 0 || changedPages.length === result.pages.length
                ? "replace"
                : "append";
            await indexPages(shop.id, mode === "replace" ? result.pages : changedPages, mode);
          } catch (error) {
            console.error("Welcly cron reindex skipped:", error);
          }
        }
        await updateShop(shop.id, {
          crawl_status: result.finished ? "ready" : "running",
          crawl_pages_done: result.done,
          crawl_pages_total: result.total,
          crawl_queue: result.queue,
          crawl_token: crawlToken,
          crawl_error: null,
          last_synced_at: new Date().toISOString(),
        });
        // Only page_meta changes, merged into the settings as they are now (an owner may have
        // saved settings while this crawl ran).
        if (result.pageMeta)
          await markSetup(shop as never, { page_meta: result.pageMeta } as never);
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
        didResync = true;
      } catch (error) {
        console.error("Welcly resync cron failed for", shop.slug, error);
      }
      await reportChanges(shop.slug, changes);
      const retentionDays = Number(
        (shop.setup as { retention_days?: number } | null)?.retention_days || 0,
      );
      if (retentionDays > 0) {
        const cutoff = new Date(now - retentionDays * 86400_000).toISOString();
        // Messages first, then conversations (see privacy.ts); a failure is logged, not hidden.
        await purgeOlderThan(shop.id, cutoff).catch((error) =>
          console.error("Welcly retention purge failed for", shop.slug, error),
        );
      }
      return { didRefresh, didResync };
    };

    // Test shops on reserved domains (stillroom.example, *.test) can never be reached. They fail
    // every day, so they never count as refreshed and would keep the oldest slots forever.
    const shopsList = (data || []).filter((shop) => !reservedTestHost(shop.site_url)).slice(0, 30);
    for (let i = 0; i < shopsList.length; i += CATALOG_CONCURRENCY) {
      const results = await Promise.all(
        shopsList.slice(i, i + CATALOG_CONCURRENCY).map(processShop),
      );
      for (const r of results) {
        if (r.didRefresh) refreshed++;
        if (r.didResync) resynced++;
      }
    }
    return Response.json({ ok: true, refreshed, resynced });
  } catch (error) {
    return failure(error);
  }
}

/** Records what changed and, when something did, tells the owner by email. */
async function reportChanges(slug: string, changes: SiteChanges) {
  try {
    const summary = changeSummary(changes);
    if (!summary) return;
    const shop = await getShop(slug);
    if (!shop) return;
    await markSetup(shop, { last_changes: summary, last_changes_at: new Date().toISOString() });
    if (!shop.owner_id || !shop.notify_email || !emailConfigured()) return;
    const day = new Date().toISOString().slice(0, 10);
    await sendEmail(
      {
        to: shop.notify_email,
        subject: `${shop.name}: your website changed, your chatbot is updated`,
        text: `${summary}\n\nSee what your chatbot read: ${appUrl}/dashboard/${shop.slug}/knowledge\n\nWelcly`,
        idempotencyKey: `${shop.id}-changes-${day}`,
      },
      { kind: "transactional" },
    );
  } catch (error) {
    console.error("Welcly change report failed for", slug, error);
  }
}
