import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPages, consumeMessage, messageCapForPlan } from "@/lib/store";
import { answerQuestion } from "@/lib/answers";
import { shopFromBearer } from "@/lib/api-auth";
import { body, failure, HttpError, limited } from "@/lib/security";
import { dispatchShopEvent } from "@/lib/hooks";
import {
  createConversation,
  getConversation,
  saveConversationMessages,
  touchConversation,
} from "@/lib/feature-store";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Server-to-server chat. Same grounding rules as the widget. */
export async function POST(req: Request) {
  try {
    const shop = await shopFromBearer(req);
    await limited(req, `api:${shop.id}`, 60, 60);
    const data = await body(
      req,
      z.object({
        message: z.string().trim().min(1).max(1000),
        conversation_id: z.string().uuid().optional(),
        lang: z.string().trim().max(16).optional(),
      }),
    );
    if (!(await consumeMessage(shop.id, shop.plan, shop.plan_status)))
      throw new HttpError(429, "Monthly message allowance reached.");

    let conversationId = data.conversation_id;
    if (conversationId) {
      const existing = await getConversation(shop.id, conversationId);
      if (!existing) conversationId = undefined;
    }
    if (!conversationId) {
      conversationId = (await createConversation(shop.id, data.message, data.lang || null)).id;
    } else {
      await touchConversation(conversationId, {
        preview: data.message,
        visitor_lang: data.lang || null,
      });
    }
    const answer = await answerQuestion(shop, await getPages(shop.id), data.message, {
      lang: data.lang,
    });
    const now = new Date().toISOString();
    const assistantMessageId = randomUUID();
    await saveConversationMessages([
      {
        id: randomUUID(),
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
    if (answer.unknown)
      await touchConversation(conversationId, { needs_reply: true });
    void dispatchShopEvent(shop, answer.unknown ? "answer.missed" : "answer.created", {
      conversation_id: conversationId,
      unknown: Boolean(answer.unknown),
      confidence: answer.confidence ?? null,
      preview: data.message.slice(0, 160),
    });
    const cap = messageCapForPlan(shop.plan, shop.plan_status);
    return Response.json({
      ...answer,
      conversation_id: conversationId,
      assistant_message_id: assistantMessageId,
      messages_cap: cap,
    });
  } catch (error) {
    return failure(error);
  }
}
