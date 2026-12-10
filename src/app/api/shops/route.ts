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
import {
  ChatbotLimitError,
  createChatbot,
  getShop,
  listChatbots,
  replacePages,
  updateShop,
} from "@/lib/store";
import { canCreateChatbot, chatbotLimitMessage } from "@/lib/plans";
import { DEMO_NAME, DEMO_SITE_URL, demoPages } from "@/lib/demo";
import { authClient } from "@/lib/supabase";
import { recordAttempt } from "@/lib/funnel";
import { appUrl } from "@/lib/config";
import type { Shop } from "@/lib/types";
import { PACKS, businessType } from "@/lib/business-types";
import {
  NDJSON,
  type CreateEvent,
  type CrawlProgress,
} from "@/lib/create-progress";

export const runtime = "nodejs";
export const maxDuration = 60;

type Report = (event: CreateEvent) => void;
const quiet: Report = () => {};

async function seedOrDemo(url: string, shopId: string, report: Report = quiet) {
  if (url === DEMO_SITE_URL) {
    const { demoCatalog, demoBrand } = await import("@/lib/demo");
    return {
      name: DEMO_NAME,
      url,
      pages: demoPages.map((p) => ({
        ...p,
        id: randomUUID(),
        shop_id: shopId,
      })),
      queue: [] as string[],
      done: 3,
      total: 3,
      skipped: 0,
      finished: true,
      catalog: demoCatalog,
      brand: demoBrand,
    };
  }
  try {
    // Lazy-load Crawlee-backed crawler so the demo path never pays that import cost.
    const { seedCrawl } = await import("@/lib/crawl/runner");
    return await seedCrawl(url, shopId, [], (event: CrawlProgress) =>
      report(event),
    );
  } catch (error) {
    throw new HttpError(
      422,
      error instanceof Error
        ? error.message
        : "We could not read that website.",
    );
  }
}

async function indexSeed(
  shopId: string,
  pages: Parameters<typeof createChatbot>[1],
) {
  try {
    const { indexPages } = await import("@/lib/crawl/index-pages");
    await indexPages(shopId, pages, "replace");
  } catch (error) {
    console.error("Welcly indexing skipped:", error);
  }
}

/** One-pass reads never reach the crawl tick, so set up starter questions and tests here. */
function firstRunLater(slug: string) {
  after(async () => {
    try {
      const shop = await getShop(slug);
      if (!shop) return;
      const { prepareFirstRun } = await import("@/lib/setup");
      await prepareFirstRun(shop);
      const { runTests } = await import("@/lib/answer-tests");
      const fresh = await getShop(slug);
      if (fresh) await runTests(fresh);
    } catch (error) {
      console.error("Welcly first-run setup failed:", error);
    }
  });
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

type Created = { status: number; body: Record<string, unknown> };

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
        storefrontPassword: z.string().max(200).optional(),
      }),
    );
    if (process.env.NODE_ENV === "development")
      console.info(
        `[welcly dev] create: storefront password ${data.storefrontPassword ? "provided" : "not provided"}`,
      );
    // Local testing only: unlock a password-protected Shopify test store first.
    if (data.storefrontPassword && process.env.NODE_ENV === "development") {
      const { unlockStorefront } = await import("@/lib/crawler");
      try {
        await unlockStorefront(data.url, data.storefrontPassword);
      } catch (error) {
        throw new HttpError(
          422,
          error instanceof Error
            ? error.message
            : "Could not unlock the store.",
        );
      }
    }
    // Who is creating, decided before any streaming so the draft cookie can ride on the headers.
    const id = randomUUID();
    const claimToken = randomBytes(32).toString("hex");
    const auth = data.slug ? null : await authClient();
    const user = auth ? (await auth.auth.getUser()).data.user : null;
    if (!data.slug && !user)
      (await cookies()).set(`welcly-draft-${id}`, claimToken, {
        httpOnly: true,
        secure: appUrl.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 86400,
      });

    const run = async (report: Report) => {
      if (data.slug) return refresh(data.slug, data.url, report);
      // Every new-site try counts in the founder's funnel, including the ones that fail.
      const started = Date.now();
      try {
        const created = await create({ url: data.url, id, claimToken, user }, report);
        const ms = Date.now() - started;
        after(() => recordAttempt(data.url, true, null, ms));
        return created;
      } catch (error) {
        const reason =
          error instanceof HttpError ? error.message : error instanceof Error ? "Unexpected error" : "Unknown";
        const ms = Date.now() - started;
        after(() => recordAttempt(data.url, false, reason, ms));
        throw error;
      }
    };

    if (!(req.headers.get("accept") || "").includes(NDJSON)) {
      const created = await run(quiet);
      return Response.json(created.body, { status: created.status });
    }

    // Live progress: one JSON event per line, ending with "done" or "error".
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: CreateEvent) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          } catch {
            /* the visitor left; the work still finishes */
          }
        };
        try {
          const created = await run(send);
          send({ kind: "done", result: created.body });
        } catch (error) {
          const status = error instanceof HttpError ? error.status : 500;
          const message =
            error instanceof HttpError
              ? error.message
              : "Something went wrong while setting up your chatbot. Please try again.";
          if (!(error instanceof HttpError))
            console.error("Welcly create failed:", error);
          send({ kind: "error", error: message, status });
        } finally {
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": `${NDJSON}; charset=utf-8`,
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return failure(error);
  }
}

async function refresh(
  slug: string,
  url: string,
  report: Report,
): Promise<Created> {
  const existing = await getShop(slug);
  if (!existing) throw new HttpError(404, "This chatbot could not be found.");
  await requireOwner(existing);
  const crawlToken = randomBytes(24).toString("hex");
  const result = await seedOrDemo(
    url || existing.site_url,
    existing.id,
    report,
  );
  report({ kind: "saving" });
  await replacePages(existing.id, result.url, result.pages);
  await indexSeed(existing.id, result.pages);
  const brandPatch =
    result.brand && !existing.brand_locked
      ? {
          logo_url: result.brand.logo_url || existing.logo_url || null,
          brand_color: result.brand.brand_color || existing.brand_color,
          brand_font: result.brand.brand_font || existing.brand_font || null,
        }
      : {};
  await updateShop(existing.id, {
    crawl_status: result.finished ? "ready" : "running",
    crawl_pages_done: result.done,
    crawl_pages_total: result.total,
    crawl_queue: result.queue,
    crawl_token: crawlToken,
    crawl_error: null,
    site_url: result.url,
    catalog: result.catalog || existing.catalog || [],
    catalog_fetched_at: new Date().toISOString(),
    ...brandPatch,
  });
  if (!result.finished) scheduleContinue(existing.slug, crawlToken);
  return {
    status: 200,
    body: {
      slug: existing.slug,
      pages: result.pages.length,
      skipped: result.skipped,
      refreshed: true,
      titles: result.pages.map((p) => p.title).slice(0, 8),
      crawl: {
        status: result.finished ? "ready" : "running",
        done: result.done,
        total: result.total,
      },
    },
  };
}

async function create(
  input: {
    url: string;
    id: string;
    claimToken: string;
    user: { id: string; email?: string | null } | null;
  },
  report: Report,
): Promise<Created> {
  const { url, id, claimToken, user } = input;
  const crawlToken = randomBytes(24).toString("hex");
  // Check the plan before the crawl so a full account never pays for one.
  const owned = user ? await listChatbots(user.id) : [];
  const allowance = canCreateChatbot(owned);
  if (user && !allowance.ok)
    throw new HttpError(403, chatbotLimitMessage(allowance.plan));
  const result = await seedOrDemo(url, id, report);
  if (url === DEMO_SITE_URL)
    for (const page of result.pages)
      report({ kind: "page", title: page.title });
  report({ kind: "saving" });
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
      "I'm not sure about that one, and I don't want to give you wrong information. Would you like me to pass your question to the team? Just leave your email.",
    brand_color: result.brand?.brand_color || "#2D5BFF",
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
    logo_url: result.brand?.logo_url || null,
    brand_font: result.brand?.brand_font || null,
    brand_locked: false,
    catalog: result.catalog || [],
    catalog_fetched_at: new Date().toISOString(),
    resync_interval: "weekly",
    last_synced_at: new Date().toISOString(),
    starter_questions: [],
    launcher_position: "right",
    show_powered_by: true,
    auto_language: true,
    // New chatbots join the owner's current plan.
    plan: allowance.plan,
    plan_status: allowance.plan === "pro" ? "active" : "inactive",
    bot_name: "Mae",
    // Starter pack: a clinic sounds professional, everyone else friendly.
    tone: PACKS[businessType(result.pages)].tone,
    leads_enabled: true,
    booking_enabled: true,
    languages: [],
    ...("platform" in result && result.platform ? { setup: { platform: result.platform } } : {}),
  };
  try {
    await createChatbot(shop, result.pages, user ? allowance.limit : undefined);
  } catch (error) {
    if (error instanceof ChatbotLimitError)
      throw new HttpError(403, chatbotLimitMessage(allowance.plan));
    throw error;
  }
  await indexSeed(id, result.pages);
  if (result.finished) firstRunLater(slug);
  if (!result.finished) scheduleContinue(slug, crawlToken);
  return {
    status: 201,
    body: {
      slug,
      pages: result.pages.length,
      skipped: result.skipped,
      titles: result.pages.map((p) => p.title).slice(0, 8),
      notice: "notice" in result ? result.notice : undefined,
      crawl: {
        status: result.finished ? "ready" : "running",
        done: result.done,
        total: result.total,
      },
    },
  };
}
