import { randomUUID } from "node:crypto";
import { answerQuestion } from "./answers";
import { cacheKey, sharedCacheGet, sharedCacheSet } from "./answer-cache";
import {
  connectionFor,
  formatForChannel,
  sendChannelText,
  type IncomingMessage,
} from "./channels";
import {
  channelConversation,
  getConversationMessages,
  saveConversationMessages,
  touchConversation,
} from "./feature-store";
import { consumeLimit, consumeMessage } from "./store";
import { VISITOR_LIMITS } from "./abuse";
import { pagesFor } from "./warm";
import { ownerIsLive } from "./live";
import { notifyOwnerPhones } from "./push";
import { appUrl } from "./config";
import { logEvent } from "./log";
import type { ShopSecrets } from "./secrets";
import type { Shop } from "./types";

type Deps = { fetchImpl?: (url: string, init: RequestInit) => Promise<Response> };

/**
 * Answers one WhatsApp or Instagram message, end to end: once per Meta message id, in the
 * customer's ongoing conversation, by the owner when they are chatting live, otherwise from the
 * shop's pages. Returns what happened, for logs and tests. Never throws.
 */
export async function handleChannelMessage(
  shop: Shop,
  secrets: ShopSecrets,
  msg: IncomingMessage,
  deps: Deps = {},
): Promise<"duplicate" | "not-connected" | "limited" | "paused" | "to-owner" | "answered" | "failed"> {
  try {
    const conn = connectionFor(msg, secrets);
    if (!conn) return "not-connected";
    // Meta redelivers when it is unsure we got a message: answer each message id once.
    const seenKey = cacheKey({ t: "channel-message", shop: shop.id, id: msg.id });
    if (await sharedCacheGet(seenKey)) return "duplicate";
    // Marked as handled only once it is handled, so a failed attempt is retried by Meta.
    const handled = () => sharedCacheSet(seenKey, "1", { shopId: shop.id });

    // The same abuse limits as the website, per WhatsApp number or Instagram user.
    for (const l of VISITOR_LIMITS) {
      if (!(await consumeLimit(`${msg.channel}-${l.name}:${shop.id}:${msg.from}`, l.count, l.seconds))) {
        await handled();
        return "limited";
      }
    }

    const { conversation } = await channelConversation(shop.id, msg.channel, msg.from, msg.text);
    const now = new Date().toISOString();
    const userMessage = {
      id: randomUUID(),
      shop_id: shop.id,
      role: "user" as const,
      content: msg.text,
      created_at: now,
      conversation_id: conversation.id,
      unknown: false,
    };
    const studioLink = `${appUrl}/dashboard/${shop.slug}/conversations/${conversation.id}`;
    const where = msg.channel === "whatsapp" ? "WhatsApp" : "Instagram";

    if (shop.paused || ownerIsLive(conversation.owner_active_at)) {
      // The owner is chatting (or the chatbot is paused): pass the message on, don't answer.
      await saveConversationMessages([userMessage]);
      await touchConversation(conversation.id, { needs_reply: true, preview: conversation.preview });
      await notifyOwnerPhones(shop.id, {
        title: `${shop.name}: new ${where} message`,
        body: msg.text,
        url: studioLink,
        tag: conversation.id,
      });
      await handled();
      return shop.paused ? "paused" : "to-owner";
    }

    const history = (await getConversationMessages(conversation.id))
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    const withinLimit = await consumeMessage(shop);
    const answer = await answerQuestion(shop, await pagesFor(shop), msg.text, {
      history,
      searchOnly: !withinLimit,
    });
    const text = formatForChannel(answer, msg.channel);
    await sendChannelText(conn, msg.from, text, deps.fetchImpl);
    await handled();
    await saveConversationMessages([
      { ...userMessage, unknown: Boolean(answer.unknown) },
      {
        id: randomUUID(),
        shop_id: shop.id,
        role: "assistant",
        content: text,
        created_at: new Date(Date.parse(now) + 1).toISOString(),
        conversation_id: conversation.id,
        unknown: false,
      },
    ]);
    if (answer.unknown) {
      // Not on the shop's pages: the owner can reply from Studio, straight to this customer.
      await touchConversation(conversation.id, { needs_reply: true });
      await notifyOwnerPhones(shop.id, {
        title: `${shop.name}: a ${where} question the chatbot couldn’t answer`,
        body: msg.text,
        url: studioLink,
        tag: conversation.id,
      });
    } else {
      await touchConversation(conversation.id, {});
    }
    logEvent("channel", { channel: msg.channel, shop: shop.slug, unknown: Boolean(answer.unknown) });
    return "answered";
  } catch (error) {
    logEvent("channel", {
      channel: msg.channel,
      shop: shop.slug,
      ok: false,
      reason: error instanceof Error ? error.message.slice(0, 120) : "error",
    });
    return "failed";
  }
}
