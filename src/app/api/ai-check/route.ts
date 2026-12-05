import { z } from "zod";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { fetchShopApi, normalizeSite } from "@/lib/crawler";
import { visibilityChecks } from "@/lib/ai-visibility";
import { recentResults } from "@/lib/recent";
import type { SourcePage } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

type Report = {
  site_url: string;
  name: string;
  score: number;
  checks: ReturnType<typeof visibilityChecks>["checks"];
};

/** The same site checked again within 10 minutes answers at once. */
const recent = recentResults<Report>(10 * 60_000);

async function readText(url: URL) {
  try {
    const res = await fetchShopApi(url, { timeoutMs: 4000, headers: { accept: "text/plain" } });
    if (!res.ok) return null;
    return (await res.text()).slice(0, 50_000);
  } catch {
    return null;
  }
}

/**
 * The free public "Can ChatGPT find your shop?" check. Reads the home page, the product feed and
 * the links it finds in one quick pass (nothing stored), plus robots.txt and llms.txt, all at once.
 */
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "ai-check", 6, 600);
    const { url } = await body(req, z.object({ url: z.string().trim().min(1).max(300) }));
    let site: URL;
    try {
      site = normalizeSite(url);
    } catch {
      throw new HttpError(400, "That doesn’t look like a website address.");
    }
    const origin = site.origin.replace(/^http:/, "https:");
    return Response.json(await recent.get(origin, () => check(site, origin)));
  } catch (error) {
    return failure(error);
  }
}

async function check(site: URL, origin: string): Promise<Report> {
  const { seedCrawl } = await import("@/lib/crawl/runner");
  const [seeded, robots, llms] = await Promise.all([
    seedCrawl(site.href, "ai-check", []).catch((error: unknown) => {
      throw new HttpError(
        422,
        error instanceof Error ? error.message : "We could not read that website.",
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
  return { site_url: seeded.url, name: seeded.name, score, checks };
}
