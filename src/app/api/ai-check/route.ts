import { z } from "zod";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { normalizeSite } from "@/lib/crawler";
import { visibilityChecks } from "@/lib/ai-visibility";
import { probeAiSignals } from "@/lib/ai-visibility-probe";
import { recentResults } from "@/lib/recent";
import type { SourcePage } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

type Report = {
  site_url: string;
  name: string;
  score: number;
  passed: number;
  total: number;
  checks: ReturnType<typeof visibilityChecks>["checks"];
};

/** The same site checked again within 10 minutes answers at once. */
const recent = recentResults<Report>(10 * 60_000);

/**
 * The free public "Can ChatGPT find your shop?" check. Reads the home page, the product feed and
 * the links it finds in one quick pass (nothing stored), plus robots.txt, sitemap.xml, llms.txt
 * and Product JSON-LD.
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
  const seeded = await seedCrawl(site.href, "ai-check", []).catch((error: unknown) => {
    throw new HttpError(
      422,
      error instanceof Error ? error.message : "We could not read that website.",
    );
  });
  // Links found but not read yet still show which policy pages exist (by address).
  const linked: SourcePage[] = seeded.queue.map((u) => ({
    id: u,
    shop_id: "ai-check",
    url: u,
    title: "",
    text: "",
    fetched_at: "",
  }));
  const allPages = [...seeded.pages, ...linked];
  const catalog = seeded.catalog || [];
  const signals = await probeAiSignals(origin, catalog, allPages);
  const { score, passed, total, checks } = visibilityChecks({
    catalog,
    pages: allPages,
    ...signals,
  });
  return { site_url: seeded.url, name: seeded.name, score, passed, total, checks };
}
