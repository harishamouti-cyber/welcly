import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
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
  crawlSite,
  pickFound,
  suggestQuestion,
  type CrawlEvent,
} from "@/lib/crawler";
import { createShop, getShop, replacePages } from "@/lib/store";
import { demoPages } from "@/lib/demo";
import { authClient } from "@/lib/supabase";
import { appUrl } from "@/lib/config";
import type { Shop } from "@/lib/types";
export const runtime = "nodejs";
export const maxDuration = 60;

const SAMPLE = "https://stillroom.example";

type Progress = { onProgress?: (e: CrawlEvent) => void; signal?: AbortSignal };

async function crawlOrDemo(url: string, shopId: string, progress: Progress = {}) {
  if (url === SAMPLE) {
    const pages = demoPages.map((p) => ({ ...p, id: randomUUID(), shop_id: shopId }));
    const emit = progress.onProgress;
    if (emit) {
      emit({ type: "open", host: "stillroom.example" });
      emit({ type: "plan", total: pages.length });
      pages.forEach((p, i) =>
        emit({
          type: "page",
          n: i + 1,
          path: p.url.replace(/^\/demo-shop/, "") || "/",
          title: p.title,
          found: pickFound(p.text),
        }),
      );
    }
    return { name: "The Stillroom", url, pages, skipped: 0 };
  }
  try {
    return await crawlSite(url, shopId, progress);
  } catch (error) {
    throw new HttpError(
      422,
      error instanceof Error
        ? error.message
        : "We could not read that website.",
    );
  }
}

function newShop(
  id: string,
  result: { name: string; url: string },
  user: { id: string; email?: string | null } | null,
  token: string,
): Shop {
  const slug = `${
    result.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "shop"
  }-${id.slice(0, 8)}`;
  return {
    id,
    slug,
    name: result.name,
    site_url: result.url,
    greeting: `Hello, welcome to ${result.name}. What can I help you with?`,
    unknown_reply:
      "I don’t know from our website. Leave your email and the shop can follow up.",
    brand_color: "#000000",
    visits_enabled: false,
    notify_email: user?.email || null,
    owner_id: user?.id || null,
    claim_hash: user ? null : hash(token),
    created_at: new Date().toISOString(),
    message_count: 0,
    message_period: new Date().toISOString().slice(0, 7),
  };
}

const draftCookie = (id: string, token: string) => ({
  name: `welcly-draft-${id}`,
  value: token,
  maxAge: 7 * 86400,
  secure: appUrl.startsWith("https:"),
});

// Reading room: one JSON line per crawl event (WELCLY-READING-ROOM-SPEC.md §3).
// The draft cookie goes on the response headers before the stream starts.
function streamCreate(
  req: Request,
  url: string,
  user: { id: string; email?: string | null } | null,
) {
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: CrawlEvent) => {
        if (req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          /* The client went away. */
        }
      };
      try {
        const result = await crawlOrDemo(url, id, {
          onProgress: send,
          signal: req.signal,
        });
        const question = suggestQuestion(result.pages);
        if (question) send({ type: "suggest", question });
        if (req.signal.aborted) return;
        const shop = newShop(id, result, user, token);
        await createShop(shop, result.pages);
        send({
          type: "done",
          slug: shop.slug,
          pages: result.pages.length,
          skipped: result.skipped,
        });
      } catch (error) {
        if (error instanceof HttpError) send({ type: "error", message: error.message });
        else {
          console.error(
            "Welcly request failed:",
            error instanceof Error ? error.message : "Unknown error",
          );
          send({
            type: "error",
            message: "We could not finish that just now. Please try again.",
          });
        }
      } finally {
        try {
          controller.close();
        } catch {
          /* Already closed. */
        }
      }
    },
  });
  const headers = new Headers({
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Accel-Buffering": "no",
  });
  if (!user) {
    const c = draftCookie(id, token);
    headers.append(
      "Set-Cookie",
      `${c.name}=${c.value}; Path=/; Max-Age=${c.maxAge}; HttpOnly; SameSite=Lax${c.secure ? "; Secure" : ""}`,
    );
  }
  return new Response(stream, { status: 200, headers });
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
      const result = await crawlOrDemo(data.url || existing.site_url, existing.id);
      await replacePages(existing.id, result.url, result.pages);
      return Response.json(
        {
          slug: existing.slug,
          pages: result.pages.length,
          skipped: result.skipped,
          refreshed: true,
        },
        { status: 200 },
      );
    }
    const auth = await authClient();
    const user = auth ? (await auth.auth.getUser()).data.user : null;
    if (req.headers.get("accept")?.includes("application/x-ndjson"))
      return streamCreate(req, data.url, user);

    const id = randomUUID();
    const result = await crawlOrDemo(data.url, id);
    const token = randomBytes(32).toString("hex");
    const shop = newShop(id, result, user, token);
    await createShop(shop, result.pages);
    if (!user) {
      const c = draftCookie(id, token);
      (await cookies()).set(c.name, c.value, {
        httpOnly: true,
        secure: c.secure,
        sameSite: "lax",
        path: "/",
        maxAge: c.maxAge,
      });
    }
    return Response.json(
      { slug: shop.slug, pages: result.pages.length, skipped: result.skipped },
      { status: 201 },
    );
  } catch (error) {
    return failure(error);
  }
}
