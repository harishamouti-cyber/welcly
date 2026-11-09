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
import { indexPages } from "@/lib/crawl/index-pages";
import { appUrl } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 60;

async function runTick(slug: string, token?: string | null) {
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This clerk could not be found.");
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
  });
  if (batch.pages.length) {
    await appendPages(shop.id, batch.pages);
    await indexPages(shop.id, batch.pages, "append");
  }
  await updateShop(shop.id, {
    crawl_status: batch.finished ? "ready" : "running",
    crawl_pages_done: batch.done,
    crawl_pages_total: batch.total,
    crawl_queue: batch.queue,
    crawl_error: null,
  });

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
    if (!shop) throw new HttpError(404, "This clerk could not be found.");
    return Response.json({
      slug,
      status: shop.crawl_status || "ready",
      done: shop.crawl_pages_done || 0,
      total: shop.crawl_pages_total || 0,
      error: shop.crawl_error || null,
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
