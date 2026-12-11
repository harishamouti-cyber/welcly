import { z } from "zod";
import { after } from "next/server";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import {
  appendPages,
  getPages,
  getShop,
  updateShop,
} from "@/lib/store";
import { continueCrawl, fingerprint } from "@/lib/crawl/runner";
import { mergeCatalog } from "@/lib/catalog";
import { indexPages } from "@/lib/crawl/index-pages";
import { appUrl } from "@/lib/config";
import { pageKind } from "@/lib/page-kinds";
import { markSetup, prepareFirstRun } from "@/lib/setup";

export const runtime = "nodejs";
export const maxDuration = 60;

async function runTick(slug: string, token?: string | null) {
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  if (token) {
    if (!shop.crawl_token || shop.crawl_token !== token)
      throw new HttpError(403, "Crawl token mismatch.");
  } else {
    await requireOwner(shop);
  }
  if (shop.crawl_status === "ready")
    return {
      slug,
      status: shop.crawl_status,
      done: shop.crawl_pages_done || 0,
      total: shop.crawl_pages_total || 0,
      finished: true,
    };

  const existing = await getPages(shop.id);
  const queue = Array.isArray(shop.crawl_queue) ? shop.crawl_queue : [];
  const batch = await continueCrawl({
    shopId: shop.id,
    siteUrl: shop.site_url,
    queue,
    existingUrls: existing.map((p) => p.url),
    existingFingerprints: existing.map((p) => fingerprint(p.text)),
    excluded: shop.excluded_paths || [],
    existingPages: existing,
    prevPageMeta: shop.setup?.page_meta,
  });
  if (batch.pages.length) {
    await appendPages(shop.id, batch.pages);
    await indexPages(shop.id, batch.pages, "append");
  }
  const catalog = mergeCatalog(shop.catalog || [], batch.newCatalog || []);
  await updateShop(shop.id, {
    crawl_status: batch.finished ? "ready" : "running",
    crawl_pages_done: batch.done,
    crawl_pages_total: batch.total,
    crawl_queue: batch.queue,
    crawl_error: null,
    ...(batch.newCatalog?.length
      ? { catalog, catalog_fetched_at: new Date().toISOString() }
      : {}),
  });
  // The progress mark lets a stalled chain be noticed and restarted (lib/crawl/resume.ts).
  await markSetup(shop, { ...(batch.pageMeta ? { page_meta: batch.pageMeta } : {}), crawl_tick_at: new Date().toISOString() });

  // Fresh pages: re-run the owner's answer tests so a changed page can't quietly break an answer.
  if (batch.finished) {
    after(async () => {
      try {
        const { runTests } = await import("@/lib/answer-tests");
        const fresh = await getShop(slug);
        if (fresh) {
          await prepareFirstRun(fresh);
          // Tests and prepared answers side by side: both fill the shared answer memory, so the
          // questions visitors ask most are answered in milliseconds from the first visit.
          const { warmAnswers } = await import("@/lib/answer-warm");
          const { listTests } = await import("@/lib/answer-tests");
          const ready = (await getShop(slug)) || fresh;
          const tested = (await listTests(ready.id)).map((t) => t.question);
          const { reviewAfterReread } = await import("@/lib/answer-changes");
          await Promise.all([
            runTests(ready),
            warmAnswers(ready, { deadlineMs: 40_000, skip: tested }),
            // Fresh public trust report, and what changed in the answers since the last read.
            reviewAfterReread(slug).catch((error) =>
              console.error("Welcly answer review failed:", error),
            ),
          ]);
        }
      } catch (error) {
        console.error("Welcly answer tests after crawl failed:", error);
      }
    });
  }

  if (!batch.finished && shop.crawl_token) {
    after(async () => {
      try {
        await fetch(`${appUrl}/api/shops/${slug}/crawl`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: appUrl,
          },
          body: JSON.stringify({ token: shop.crawl_token }),
        });
      } catch (error) {
        console.error("Welcly crawl continue failed:", error);
      }
    });
  }

  return {
    slug,
    status: batch.finished ? "ready" : "running",
    done: batch.done,
    total: batch.total,
    added: batch.pages.length,
    finished: batch.finished,
  };
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    const pages = await getPages(shop.id);
    const kinds = { products: 0, policies: 0, pages: 0 };
    for (const page of pages) {
      kinds[pageKind(page.url, page.title)] += 1;
    }
    return Response.json({
      slug,
      status: shop.crawl_status || "ready",
      done: shop.crawl_pages_done || pages.length,
      total: shop.crawl_pages_total || pages.length,
      error: shop.crawl_error || null,
      titles: pages
        .slice()
        .reverse()
        .map((p) => p.title)
        .slice(0, 8),
      kinds,
    });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    let token: string | undefined;
    try {
      const data = await body(
        req,
        z.object({ token: z.string().min(8).max(128).optional() }),
      );
      token = data.token;
    } catch {
      token = undefined;
    }
    return Response.json(await runTick(slug, token));
  } catch (error) {
    return failure(error);
  }
}
