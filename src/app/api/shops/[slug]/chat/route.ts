import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { getShop, consumeMessage } from "@/lib/store";
import { sharedCache } from "@/lib/rate-limit";
import { pagesFor } from "@/lib/warm";
import { ownerIsLive } from "@/lib/live";
import { VISITOR_LIMITS, hasNoWords, isRepeat, shopFlooded } from "@/lib/abuse";
import { photoDescription, photoQuestion } from "@/lib/photo";
import { productGapQuestion, productPath, recordProductQuestion } from "@/lib/product-qa";
import { notifyOwnerPhones } from "@/lib/push";
import { appUrl } from "@/lib/config";
import { answerQuestion, pausedReply } from "@/lib/answers";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { dispatchShopEvent } from "@/lib/hooks";
import { markSetup } from "@/lib/setup";
import { resumeStalledCrawl } from "@/lib/crawl/resume";
import { botName } from "@/lib/types";
import { emailConfigured, sendEmail } from "@/lib/email";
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
    const shop = await sharedCache(`chat-shop:${slug}`, 30, () => getShop(slug));
    if (shop && !shop.paused) await pagesFor(shop);
  } catch {
    /* a failed warm-up only means the first question does the work */
  }
  return new Response(null, { status: 204, headers });
}

type Payload = Record<string, unknown> & { content: string };

/**
 * One visitor message, start to finish. `onConversation` hears the conversation id as soon as it
 * exists; `onDelta` hears verified answer words as the model writes them. Database steps that do
 * not depend on each other run side by side, and the conversation row is written while the answer
 * is being worked out rather than before it.
 */
async function handleMessage(
  req: Request,
  slug: string,
  hooks: {
    deferPersistence?: boolean;
    onConversation?: (id: string) => void;
    onDelta?: (text: string) => void;
  } = {},
): Promise<Payload> {
  const shop = await sharedCache(`chat-shop:${slug}`, 30, () => getShop(slug));
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  resumeStalledCrawl(shop);
  // Abuse limits (see abuse.ts): per visitor a minute, an hour and a day, and per shop.
  const [flooded, , , , data] = await Promise.all([
    shopFlooded(shop),
    limited(req, `chat:${shop.id}`, VISITOR_LIMITS[0].count, VISITOR_LIMITS[0].seconds),
    limited(req, `chat-h:${shop.id}`, VISITOR_LIMITS[1].count, VISITOR_LIMITS[1].seconds),
    limited(req, `chat-d:${shop.id}`, VISITOR_LIMITS[2].count, VISITOR_LIMITS[2].seconds),
    body(
      req,
      z.object({
        message: z.string().trim().min(1).max(1000),
        conversation_id: z.string().uuid().optional(),
        lang: z.string().trim().max(16).optional(),
        page_url: z.string().trim().max(2000).optional(),
        photo_id: z.string().regex(/^[a-f0-9]{64}$/).optional(),
        // The shopper's cart is a hint, never a reason to fail their message: long titles are
        // trimmed, and a malformed cart is dropped.
        cart: z
          .object({
            total: z.number().finite().min(0).max(100_000_000),
            currency: z.string().trim().regex(/^[A-Za-z]{3}$/).optional().nullable(),
            items: z
              .array(z.string().transform((t) => t.trim().slice(0, 160)))
              .transform((a) => a.slice(0, 50))
              .optional(),
          })
          .optional()
          .catch(undefined),
      }),
    ),
  ]);
  // A photo question: the photo was read when it was attached; add what it shows to the question.
  const photo = data.photo_id ? await photoDescription(data.photo_id) : null;
  if (data.photo_id && !photo)
    throw new HttpError(400, "That photo has expired. Please attach it again.");
  const photoMatch = photo ? photoQuestion(data.message, photo, shop.catalog || []) : null;
  const questionText = photoMatch ? photoMatch.text : data.message;
  const savedText = photo ? `${data.message} [photo: ${photo}]` : data.message;
  if (flooded)
    throw new HttpError(429, "This chat is very busy right now. Please try again in a minute.");
  if (shop.paused) return pausedReply() as Payload;
  // No words at all: a friendly nudge, without the model and without using the allowance.
  if (!photo && hasNoWords(data.message))
    return {
      content: `Ask me anything about ${shop.name}: products, delivery, returns or opening hours.`,
      sources: [],
      unknown: false,
      conversation_id: data.conversation_id,
    } as Payload;
  // Start the pages read, earlier conversation lookup, and (for brand-new conversations)
  // the monthly allowance check side by side so we never stack serial DB round-trips.
  const pagesPromise = pagesFor(shop);
  void pagesPromise.catch(() => {}); // an early return below must not leave it unhandled
  const isNewConversation = !data.conversation_id;
  const earlyConsumePromise = isNewConversation ? consumeMessage(shop) : null;
  if (earlyConsumePromise) void earlyConsumePromise.catch(() => {});
  const [existingConv, priorMsgs] = await Promise.all([
    data.conversation_id
      ? getConversation(shop.id, data.conversation_id)
      : Promise.resolve(null),
    data.conversation_id
      ? getConversationMessages(data.conversation_id)
      : Promise.resolve([]),
  ]);
  // The owner is chatting with this visitor right now: pass the message on instead of answering.
  if (existingConv && data.conversation_id && ownerIsLive(existingConv.owner_active_at)) {
    const now = new Date().toISOString();
    await saveConversationMessages([
      {
        id: randomUUID(),
        shop_id: shop.id,
        role: "user",
        content: savedText,
        created_at: now,
        conversation_id: data.conversation_id,
        unknown: false,
      },
    ]);
    await touchConversation(data.conversation_id, { needs_reply: true, preview: existingConv.preview });
    hooks.onConversation?.(data.conversation_id);
    void notifyOwnerPhones(shop.id, {
      title: `${shop.name}: new message`,
      body: data.message,
      url: `${appUrl}/dashboard/${shop.slug}/conversations/${data.conversation_id}`,
      tag: data.conversation_id,
    }).catch(() => {});
    return {
      content: `Sent to the ${shop.name} team. They are in this chat and will reply here.`,
      sources: [],
      unknown: false,
      live: true,
      conversation_id: data.conversation_id,
    } as Payload;
  }

  // The same message for the third time in a row: repeat the last answer, free.
  if (!photo && existingConv && data.conversation_id) {
    const asked = priorMsgs.filter((m) => m.role === "user").map((m) => m.content);
    const lastAnswer = [...priorMsgs].reverse().find((m) => m.role === "assistant");
    if (lastAnswer && isRepeat(data.message, asked)) {
      hooks.onConversation?.(data.conversation_id);
      return {
        content: lastAnswer.content,
        sources: [],
        unknown: false,
        conversation_id: data.conversation_id,
      } as Payload;
    }
  }
  // Only a message the chatbot will answer counts toward the monthly allowance.
  const withinLimit = await (earlyConsumePromise ?? consumeMessage(shop));
  const searchOnly = !withinLimit;
  if (searchOnly) {
    const period = new Date().toISOString().slice(0, 7);
    if (shop.setup?.limit_notified_period !== period) {
      void markSetup(shop, { limit_notified_period: period }).catch(() => {});
      if (shop.notify_email && emailConfigured()) {
        void sendEmail(
          {
            to: shop.notify_email,
            subject: `${botName(shop)} reached its monthly message limit (${shop.name})`,
            text: `${shop.name} reached its monthly message allowance.\n\nYour chatbot is still live in search-only mode. It keeps answering with verified quotes from your pages and capturing visitor emails until the limit resets next month.`,
          },
          { kind: "transactional" },
        ).catch(() => {});
      }
    }
    dispatchShopEvent(shop, "answer.missed", {
      question: data.message,
      reason: "allowance_search_only",
    }).catch(() => {});
  }

  const history: Array<{ role: "user" | "assistant"; content: string }> =
    existingConv
      ? priorMsgs.slice(-6).map((m) => ({
          role: m.role,
          content: m.content,
        }))
      : [];
  // A new conversation is created while the answer is being worked out, not before it.
  const conversationPromise: Promise<string> =
    existingConv && data.conversation_id
      ? Promise.resolve(data.conversation_id)
      : createConversation(shop.id, data.message, data.lang || null).then((c) => c.id);
  if (existingConv && data.conversation_id) {
    void touchConversation(data.conversation_id, {
      preview: data.message,
      visitor_lang: data.lang || null,
    }).catch(() => {});
  }
  void conversationPromise.then((id) => hooks.onConversation?.(id)).catch(() => {});

  const [answer, activeConversationId] = await Promise.all([
    pagesPromise.then((pages) =>
      answerQuestion(shop, pages, questionText, {
        lang: data.lang,
        history,
        searchOnly,
        pageUrl: data.page_url,
        onDelta: hooks.onDelta,
        photoProduct: photoMatch?.product ?? null,
        cart: data.cart ?? null,
      }),
    ),
    conversationPromise,
  ]);
  // An answer about exactly one product: keep the question for that product's page (the owner
  // approves before anything is shown). Photo questions are left out (their text is generated).
  const products = (answer.cards || []).filter((c) => c.kind === "product");
  if (!answer.unknown && !photo && products.length === 1) {
    const item = products[0];
    const save = () =>
      recordProductQuestion({
        shopId: shop.id,
        productUrl: item.url,
        productTitle: item.title,
        question: data.message,
        answer: answer.content,
      });
    try {
      after(save);
    } catch {
      void save();
    }
  }
  // Not answered, on a product's own page, about that product: a gap in that page. Kept with an
  // empty answer for the owner to fill in (Product questions); never shown until they do.
  const pagePath = !photo && answer.unknown && data.page_url ? productPath(data.page_url) : "";
  const pageProduct = pagePath ? (shop.catalog || []).find((c) => productPath(c.url) === pagePath) : undefined;
  if (pageProduct && productGapQuestion(data.message)) {
    const save = () =>
      recordProductQuestion({
        shopId: shop.id,
        productUrl: pageProduct.url,
        productTitle: pageProduct.title,
        question: data.message,
        answer: "",
      });
    try {
      after(save);
    } catch {
      void save();
    }
  }
  const now = new Date().toISOString();
  const userMessageId = randomUUID();
  const assistantMessageId = randomUUID();
  const persist = async () => {
    await saveConversationMessages([
      {
        id: userMessageId,
        shop_id: shop.id,
        role: "user",
        content: savedText,
        created_at: now,
        conversation_id: activeConversationId,
        unknown: Boolean(answer.unknown),
      },
      {
        id: assistantMessageId,
        shop_id: shop.id,
        role: "assistant",
        content: answer.content,
        // One millisecond later, so the question always sorts before its answer.
        created_at: new Date(Date.parse(now) + 1).toISOString(),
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
  if (hooks.deferPersistence) {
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
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;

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
            // The first byte goes out at once; checks, the conversation and the answer follow.
            send("status", { typing: true });
            let live = false;
            const payload = await handleMessage(req, slug, {
              deferPersistence: true,
              onConversation: (id) => send("status", { typing: true, conversation_id: id }),
              onDelta: (text) => {
                live = true;
                send("delta", { text });
              },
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
                err instanceof HttpError || err instanceof Error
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

    const payload = await handleMessage(req, slug);
    return Response.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
