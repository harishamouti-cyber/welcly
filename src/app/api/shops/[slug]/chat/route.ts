import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getShop, getPages, consumeMessage } from "@/lib/store";
import { allowanceReply, answerQuestion, pausedReply } from "@/lib/answers";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { dispatchShopEvent } from "@/lib/hooks";
import {
  createConversation,
  getConversation,
  saveConversationMessages,
  touchConversation,
} from "@/lib/feature-store";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await limited(req, `chat:${shop.id}`, 20, 60);
    await limited(req, `shop-total:${shop.id}`, 200, 3600);
    const data = await body(
      req,
      z.object({
        message: z.string().trim().min(1).max(1000),
        conversation_id: z.string().uuid().optional(),
        lang: z.string().trim().max(16).optional(),
      }),
    );
    if (shop.paused) return Response.json(pausedReply());
    // At the monthly allowance the chatbot never goes silent: it hands over to the owner.
    if (!(await consumeMessage(shop))) {
      dispatchShopEvent(shop, "answer.missed", {
        question: data.message,
        reason: "allowance",
      }).catch(() => {});
      return Response.json(allowanceReply(shop));
    }

    const pagesPromise = getPages(shop.id);
    let conversationId = data.conversation_id;
    if (conversationId) {
      const existing = await getConversation(shop.id, conversationId);
      if (!existing) conversationId = undefined;
    }
    if (!conversationId) {
      const created = await createConversation(
        shop.id,
        data.message,
        data.lang || null,
      );
      conversationId = created.id;
    } else {
      await touchConversation(conversationId, {
        preview: data.message,
        visitor_lang: data.lang || null,
      });
    }

    const answer = await answerQuestion(shop, await pagesPromise, data.message, {
      lang: data.lang,
    });
    const now = new Date().toISOString();
    const userMessageId = randomUUID();
    const assistantMessageId = randomUUID();
    await saveConversationMessages([
      {
        id: userMessageId,
        shop_id: shop.id,
        role: "user",
        content: data.message,
        created_at: now,
        conversation_id: conversationId,
        unknown: Boolean(answer.unknown),
      },
      {
        id: assistantMessageId,
        shop_id: shop.id,
        role: "assistant",
        content: answer.content,
        created_at: now,
        conversation_id: conversationId,
        unknown: false,
      },
    ]);
    if (answer.unknown) {
      await touchConversation(conversationId, { needs_reply: true });
    }
    void dispatchShopEvent(
      shop,
      answer.unknown ? "answer.missed" : "answer.created",
      {
        conversation_id: conversationId,
        unknown: Boolean(answer.unknown),
        confidence: answer.confidence ?? null,
        preview: data.message.slice(0, 160),
      },
    );
    const payload = {
      ...answer,
      conversation_id: conversationId,
      assistant_message_id: assistantMessageId,
    };
    if (req.headers.get("accept")?.includes("text/event-stream")) {
      const body = `data: ${JSON.stringify(payload)}\n\n`;
      return new Response(body, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    return Response.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
