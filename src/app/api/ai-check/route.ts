import { z } from "zod";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { fetchShopApi, normalizeSite } from "@/lib/crawler";
import { visibilityChecks } from "@/lib/ai-visibility";
import type { SourcePage } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

async function readText(url: URL) {
  try {
    const res = await fetchShopApi(url, {
      timeoutMs: 4000,
      headers: { accept: "text/plain" },
    });
    if (!res.ok) return null;
    return (await res.text()).slice(0, 50_000);
  } catch {
    return null;
  }
}

/**
 * The free public "Can ChatGPT find your shop?" check. Reads the home page, the product feed and
 * the links it finds (one quick pass, nothing stored), plus robots.txt and llms.txt.
 */
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "ai-check", 6, 600);
    const { url } = await body(
      req,
      z.object({ url: z.string().trim().min(1).max(300) }),
    );
    let site: URL;
    try {
      site = normalizeSite(url);
    } catch {
      throw new HttpError(400, "That doesn’t look like a website address.");
    }
    const origin = site.origin.replace(/^http:/, "https:");
    const { seedCrawl } = await import("@/lib/crawl/runner");
    const [seeded, robots, llms] = await Promise.all([
      seedCrawl(site.href, "ai-check", []).catch((error: unknown) => {
        throw new HttpError(
          422,
          error instanceof Error
            ? error.message
            : "We could not read that website.",
        );
      }),
      readText(new URL("/robots.txt", origin)),
      readText(new URL("/llms.txt", origin)),
    ]);
    // Links found but not read yet still show which policy pages exist (by address).
    const linked: SourcePage[] = seeded.queue.map((u) => ({
      id: u,
      shop_id: "ai-check",
      url: u,
      title: "",
      text: "",
      fetched_at: "",
    }));
    const { score, checks } = visibilityChecks({
      catalog: seeded.catalog || [],
      pages: [...seeded.pages, ...linked],
      robots,
      hasLlmsTxt: Boolean(llms && /^#\s/m.test(llms)),
    });
    return Response.json({
      site_url: seeded.url,
      name: seeded.name,
      score,
      checks,
    });
  } catch (error) {
    return failure(error);
  }
}
