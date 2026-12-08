import { recordAudit } from "@/lib/audit";
import { randomBytes } from "node:crypto";
import { DEMO_SITE_URL } from "@/lib/demo";
import { after } from "next/server";
import { z } from "zod";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import { getPages, getShop, replacePages, updateShop } from "@/lib/store";
import { changeSummary, diffSite } from "@/lib/changes";
import { markSetup } from "@/lib/setup";
import { warmAnswers } from "@/lib/answer-warm";
import { appUrl } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Full re-crawl: reseed pages then continue in background ticks. */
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
    const payload = await body(
      req,
      z.object({ force: z.boolean().optional() }).optional().default({}),
    );
    const force = Boolean(payload.force);

    if (shop.site_url === DEMO_SITE_URL) {
      await updateShop(shop.id, {
        crawl_status: "ready",
        crawl_error: null,
        crawl_pages_done: 3,
        crawl_pages_total: 3,
        crawl_queue: [],
      });
      return Response.json({ ok: true, status: "ready" });
    }

    const crawlToken = randomBytes(24).toString("hex");
    const { seedCrawl } = await import("@/lib/crawl/runner");
    const before = { pages: await getPages(shop.id), catalog: shop.catalog || [] };
    const result = await seedCrawl(
      shop.site_url,
      shop.id,
      shop.excluded_paths || [],
      undefined,
      force
        ? undefined
        : {
            existingPages: before.pages,
            prevPageMeta: shop.setup?.page_meta,
          },
    );
    const diff = diffSite(before, {
      pages: result.pages,
      catalog: result.catalog || shop.catalog || [],
      finished: result.finished,
    });
    const summary = changeSummary(diff);
    const changedPages = result.changedPages ?? result.pages;
    const pagesMutated =
      force ||
      changedPages.length > 0 ||
      diff.removed.length > 0 ||
      result.pages.length !== before.pages.length;

    if (pagesMutated) {
      await replacePages(shop.id, result.url, result.pages);
      try {
        const { indexPages } = await import("@/lib/crawl/index-pages");
        const mode =
          force || diff.removed.length > 0 || changedPages.length === result.pages.length
            ? "replace"
            : "append";
        await indexPages(shop.id, mode === "replace" ? result.pages : changedPages, mode);
      } catch (error) {
        console.error("Welcly reindex skipped:", error);
      }
    }
    const brandPatch =
      result.brand && !shop.brand_locked
        ? {
            logo_url: result.brand.logo_url || shop.logo_url || null,
            brand_color: result.brand.brand_color || shop.brand_color,
            brand_font: result.brand.brand_font || shop.brand_font || null,
          }
        : {};
    await updateShop(shop.id, {
      crawl_status: result.finished ? "ready" : "running",
      crawl_pages_done: result.done,
      crawl_pages_total: result.total,
      crawl_queue: result.queue,
      crawl_token: crawlToken,
      crawl_error: null,
      site_url: result.url,
      catalog: result.catalog || shop.catalog || [],
      catalog_fetched_at: new Date().toISOString(),
      last_synced_at: new Date().toISOString(),
      ...brandPatch,
    });

    await markSetup(shop, {
      last_changes: summary || "Nothing changed since the last read.",
      last_changes_at: new Date().toISOString(),
      ...(result.pageMeta ? { page_meta: result.pageMeta } : {}),
    });

    if (result.finished) {
      // Pages changed, so prepared answers have new keys: prepare the common ones again.
      after(async () => {
        const fresh = await getShop(slug).catch(() => null);
        if (!fresh) return;
        const { reviewAfterReread } = await import("@/lib/answer-changes");
        await Promise.all([
          warmAnswers(fresh, { deadlineMs: 45_000 }),
          reviewAfterReread(slug).catch((error) =>
            console.error("Welcly answer review failed:", error),
          ),
        ]);
      });
    }
    if (!result.finished) {
      after(async () => {
        try {
          await fetch(`${appUrl}/api/shops/${slug}/crawl`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: appUrl,
            },
            body: JSON.stringify({ token: crawlToken }),
          });
        } catch (error) {
          console.error("Welcly resync continue failed:", error);
        }
      });
    }

    await recordAudit(shop, "site.reread", { pages: result.done });
    return Response.json({
      ok: true,
      status: result.finished ? "ready" : "running",
      done: result.done,
      total: result.total,
    });
  } catch (error) {
    return failure(error);
  }
}
