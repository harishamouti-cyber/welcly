import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { getShop, consumeMessage } from "@/lib/store";
import { pagesFor } from "@/lib/warm";
import { answerQuestion, pausedReply } from "@/lib/answers";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { dispatchShopEvent } from "@/lib/hooks";
import { markSetup } from "@/lib/setup";
import { botName } from "@/lib/types";
import {
  createConversation,
  getConversation,
  getConversationMessages,
  saveConversationMessages,
  touchConversation,
} from "@/lib/feature-store";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Splits verified text into small word groups for smooth progressive SSE streaming. */
function chunkWords(text: string): string[] {
  const words = text.match(/\S+\s*/g) || [text];
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 3) {
    out.push(words.slice(i, i + 3).join(""));
  }
  return out;
}

/**
 * Wake-up ping, sent when a visitor hovers or opens the chat bubble: load this route's code, open
 * the database connection and read the shop's pages now, so the first question skips all of it.
 * No message is used and nothing is saved.
 */
const woke = new Map<string, number>();
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" };
  // Once per shop per server every 20 seconds is plenty; extra pings cost nothing.
  if (!/^[a-z0-9-]{1,90}$/.test(slug) || (woke.get(slug) || 0) > Date.now() - 20_000)
    return new Response(null, { status: 204, headers });
  woke.set(slug, Date.now());
  if (woke.size > 1000) woke.delete(woke.keys().next().value as string);
  try {
    const shop = await getShop(slug);
    if (shop && !shop.paused) await pagesFor(shop);
  } catch {
    /* a failed warm-up only means the first question does the work */
  }
  return new Response(null, { status: 204, headers });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await Promise.all([
      limited(req, `chat:${shop.id}`, 20, 60),
      limited(req, `shop-total:${shop.id}`, 200, 3600),
    ]);
    const data = await body(
      req,
      z.object({
        message: z.string().trim().min(1).max(1000),
        conversation_id: z.string().uuid().optional(),
        lang: z.string().trim().max(16).optional(),
        page_url: z.string().trim().max(2000).optional(),
      }),
    );
    if (shop.paused) return Response.json(pausedReply());
    // Start pages read, monthly allowance check, and prior conversation load in parallel.
    const pagesPromise = pagesFor(shop);
    const [withinLimit, existingConv, priorMsgs] = await Promise.all([
      consumeMessage(shop),
      data.conversation_id
        ? getConversation(shop.id, data.conversation_id)
        : Promise.resolve(null),
      data.conversation_id
        ? getConversationMessages(data.conversation_id)
        : Promise.resolve([]),
    ]);
    const searchOnly = !withinLimit;
    if (searchOnly) {
      const period = new Date().toISOString().slice(0, 7);
      if (shop.setup?.limit_notified_period !== period) {
        void markSetup(shop, { limit_notified_period: period }).catch(() => {});
        if (shop.notify_email && process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
          void fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: process.env.EMAIL_FROM,
              to: [shop.notify_email],
              subject: `${botName(shop)} reached its monthly message limit (${shop.name})`,
              text: `${shop.name} reached its monthly message allowance.\n\nYour chatbot is still live in search-only mode — it keeps answering with verified quotes from your pages and capturing visitor emails until the limit resets next month.`,
            }),
          }).catch(() => {});
        }
      }
      dispatchShopEvent(shop, "answer.missed", {
        question: data.message,
        reason: "allowance_search_only",
      }).catch(() => {});
    }

    let conversationId = existingConv ? data.conversation_id : undefined;
    const history: Array<{ role: "user" | "assistant"; content: string }> =
      existingConv
        ? priorMsgs.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          }))
        : [];
    if (!conversationId) {
      const created = await createConversation(
        shop.id,
        data.message,
        data.lang || null,
      );
      conversationId = created.id;
    } else {
      void touchConversation(conversationId, {
        preview: data.message,
        visitor_lang: data.lang || null,
      }).catch(() => {});
    }

    const activeConversationId = conversationId;
    const computePayload = async (
      deferPersistence = false,
      onDelta?: (text: string) => void,
    ) => {
      const answer = await answerQuestion(shop, await pagesPromise, data.message, {
        lang: data.lang,
        history,
        searchOnly,
        pageUrl: data.page_url,
        onDelta,
      });
      const now = new Date().toISOString();
      const userMessageId = randomUUID();
      const assistantMessageId = randomUUID();
      const persist = async () => {
        await saveConversationMessages([
          {
            id: userMessageId,
            shop_id: shop.id,
            role: "user",
            content: data.message,
            created_at: now,
            conversation_id: activeConversationId,
            unknown: Boolean(answer.unknown),
          },
          {
            id: assistantMessageId,
            shop_id: shop.id,
            role: "assistant",
            content: answer.content,
            created_at: now,
            conversation_id: activeConversationId,
            unknown: false,
          },
        ]);
        if (answer.unknown) {
          await touchConversation(activeConversationId, { needs_reply: true });
        }
        await dispatchShopEvent(
          shop,
          answer.unknown ? "answer.missed" : "answer.created",
          {
            conversation_id: activeConversationId,
            unknown: Boolean(answer.unknown),
            confidence: answer.confidence ?? null,
            preview: data.message.slice(0, 160),
          },
        );
      };
      if (deferPersistence) {
        try {
          after(() => persist().catch(() => {}));
        } catch {
          void persist().catch(() => {});
        }
      } else {
        await persist();
      }
      return {
        ...answer,
        conversation_id: activeConversationId,
        assistant_message_id: assistantMessageId,
      };
    };

    if (req.headers.get("accept")?.includes("text/event-stream")) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (event: string, payload: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
            );
          };
          try {
            // Signal typing at once. Verified words then stream as the model writes them; the
            // final, fully checked answer in "done" replaces whatever was shown.
            send("status", { typing: true, conversation_id: activeConversationId });
            let live = false;
            const payload = await computePayload(true, (text) => {
              live = true;
              send("delta", { text });
            });
            if (!live) {
              // A remembered or prepared answer arrives whole: show it quickly, a few words at a time.
              const chunks = chunkWords(payload.content);
              for (const chunk of chunks) {
                send("delta", { text: chunk });
                if (chunks.length > 1) {
                  await new Promise((resolve) => setTimeout(resolve, 12));
                }
              }
            }
            send("done", payload);
          } catch (err) {
            send("error", {
              error:
                err instanceof Error
                  ? err.message
                  : "Your message could not be sent.",
            });
          } finally {
            controller.close();
          }
        },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-store, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const payload = await computePayload();
    return Response.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
