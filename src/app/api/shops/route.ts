import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import {
  body,
  failure,
  hash,
  limited,
  requireOwner,
  sameOrigin,
  HttpError,
} from "@/lib/security";
import { seedCrawl } from "@/lib/crawl/runner";
import { indexPages } from "@/lib/crawl/index-pages";
import { createShop, getShop, replacePages, updateShop } from "@/lib/store";
import { demoPages } from "@/lib/demo";
import { authClient } from "@/lib/supabase";
import { appUrl } from "@/lib/config";
import type { Shop } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

async function seedOrDemo(url: string, shopId: string) {
  if (url === "https://stillroom.example")
    return {
      name: "The Stillroom",
      url,
      pages: demoPages.map((p) => ({ ...p, id: randomUUID(), shop_id: shopId })),
      queue: [] as string[],
      done: 3,
      total: 3,
      skipped: 0,
      finished: true,
    };
  try {
    return await seedCrawl(url, shopId);
  } catch (error) {
    throw new HttpError(
      422,
      error instanceof Error
        ? error.message
        : "We could not read that website.",
    );
  }
}

function scheduleContinue(slug: string, token: string) {
  after(async () => {
    try {
      await fetch(`${appUrl}/api/shops/${slug}/crawl`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: appUrl,
        },
        body: JSON.stringify({ token }),
      });
    } catch (error) {
      console.error("Welcly background crawl failed:", error);
    }
  });
}

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "create", 15, 3600);
    const data = await body(
      req,
      z.object({
        url: z.string().trim().min(1).max(2000),
        slug: z.string().trim().min(1).max(90).optional(),
        allowed: z.literal(true, {
          error: "Please confirm you are allowed to use this website.",
        }),
      }),
    );
    if (data.slug) {
      const existing = await getShop(data.slug);
      if (!existing) throw new HttpError(404, "This clerk could not be found.");
      await requireOwner(existing);
      const token = randomBytes(24).toString("hex");
      const result = await seedOrDemo(data.url || existing.site_url, existing.id);
      await replacePages(existing.id, result.url, result.pages);
      await indexPages(existing.id, result.pages, "replace");
      await updateShop(existing.id, {
        crawl_status: result.finished ? "ready" : "running",
        crawl_pages_done: result.done,
        crawl_pages_total: result.total,
        crawl_queue: result.queue,
        crawl_token: token,
        crawl_error: null,
        site_url: result.url,
      });
      if (!result.finished) scheduleContinue(existing.slug, token);
      return Response.json(
        {
          slug: existing.slug,
          pages: result.pages.length,
          skipped: result.skipped,
          refreshed: true,
          crawl: {
            status: result.finished ? "ready" : "running",
            done: result.done,
            total: result.total,
          },
        },
        { status: 200 },
      );
    }
    const id = randomUUID();
    const crawlToken = randomBytes(24).toString("hex");
    const claimToken = randomBytes(32).toString("hex");
    const result = await seedOrDemo(data.url, id);
    const auth = await authClient();
    const user = auth ? (await auth.auth.getUser()).data.user : null;
    const slug = `${
      result.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48) || "shop"
    }-${id.slice(0, 8)}`;
    const shop: Shop = {
      id,
      slug,
      name: result.name,
      site_url: result.url,
      greeting: `Hello, welcome to ${result.name}. What can I help you with?`,
      unknown_reply:
        "I don’t know from our website. Leave your email and the shop can follow up.",
      brand_color: "#3C5946",
      visits_enabled: false,
      notify_email: user?.email || null,
      owner_id: user?.id || null,
      claim_hash: user ? null : hash(claimToken),
      created_at: new Date().toISOString(),
      message_count: 0,
      message_period: new Date().toISOString().slice(0, 7),
      crawl_status: result.finished ? "ready" : "running",
      crawl_pages_done: result.done,
      crawl_pages_total: result.total,
      crawl_error: null,
      crawl_token: crawlToken,
      crawl_queue: result.queue,
    };
    await createShop(shop, result.pages);
    await indexPages(id, result.pages, "replace");
    if (!user)
      (await cookies()).set(`welcly-draft-${id}`, claimToken, {
        httpOnly: true,
        secure: appUrl.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 86400,
      });
    if (!result.finished) scheduleContinue(slug, crawlToken);
    return Response.json(
      {
        slug,
        pages: result.pages.length,
        skipped: result.skipped,
        crawl: {
          status: result.finished ? "ready" : "running",
          done: result.done,
          total: result.total,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return failure(error);
  }
}
