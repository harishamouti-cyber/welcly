import { z } from "zod";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { normalizeSite } from "@/lib/crawler";
import { seedCrawl } from "@/lib/crawl/runner";
import { summarizeLearned } from "@/lib/page-kinds";
import { runTrustCheck } from "@/lib/trust-report";
import { demoPages, demoShop } from "@/lib/demo";
import type { Shop, SourcePage } from "@/lib/types";

import { recentResults } from "@/lib/recent";

export const runtime = "nodejs";

/** The same store graded again within 10 minutes answers at once. */
const recent = recentResults<Record<string, unknown>>(10 * 60_000);
export const maxDuration = 30;

function computeGrade(input: {
  pagesCount: number;
  productsCount: number;
  foundPolicies: number;
  jsHeavy: boolean;
  madeUp: number;
}) {
  let score = 40;
  if (input.pagesCount >= 5) score += 15;
  else if (input.pagesCount >= 2) score += 8;
  if (input.productsCount >= 10) score += 15;
  else if (input.productsCount >= 1) score += 8;
  score += Math.min(20, input.foundPolicies * 5);
  if (input.madeUp === 0) score += 10;
  if (input.jsHeavy) score -= 25;
  score = Math.max(20, Math.min(100, score));
  const letter =
    score >= 90
      ? "A+"
      : score >= 80
        ? "A"
        : score >= 68
          ? "B"
          : score >= 52
            ? "C"
            : "D";
  return { score, letter };
}

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "grader", 6, 600);
    const { url, sample } = await body(
      req,
      z.object({
        url: z.string().trim().max(300).optional(),
        sample: z.boolean().optional(),
      }),
    );

    if (sample) {
      const learned = summarizeLearned(demoPages, demoShop.catalog || []);
      const trust = await runTrustCheck(demoShop, demoPages);
      const grade = computeGrade({
        pagesCount: learned.pagesCount,
        productsCount: learned.productsCount,
        foundPolicies: learned.found.length,
        jsHeavy: false,
        madeUp: trust.made_up,
      });
      return Response.json({
        site_url: demoShop.site_url,
        name: demoShop.name,
        grade,
        learned,
        js_heavy: false,
        js_note: null,
        trust,
        sample: true,
      });
    }

    if (!url) throw new HttpError(400, "Enter a store URL to grade.");
    const cleanUrl = normalizeSite(url).href;
    return Response.json(await recent.get(cleanUrl, () => grade(cleanUrl)));
  } catch (error) {
    return failure(error);
  }
}

async function grade(cleanUrl: string): Promise<Record<string, unknown>> {
  const seeded = await seedCrawl(cleanUrl, "grader-temp", []);
  const host = new URL(cleanUrl).hostname.replace(/^www\./, "");
  const catalog = seeded.catalog || [];
  const tempShop: Shop = {
    ...demoShop,
    id: "grader-temp",
    slug: "grader-temp",
    name: seeded.name || host,
    site_url: seeded.url || cleanUrl,
    catalog,
  };
  const pages: SourcePage[] = seeded.pages;
  const learned = summarizeLearned(pages, catalog);
  const trust = await runTrustCheck(tempShop, pages);
  const grade = computeGrade({
    pagesCount: learned.pagesCount,
    productsCount: learned.productsCount,
    foundPolicies: learned.found.length,
    jsHeavy: Boolean(seeded.jsHeavy),
    madeUp: trust.made_up,
  });

  return {
    site_url: seeded.url || cleanUrl,
    name: tempShop.name,
    grade,
    learned,
    queued_more: seeded.queue.length,
    js_heavy: Boolean(seeded.jsHeavy),
    js_note: seeded.notice || null,
    trust,
    sample: false,
  };
}
