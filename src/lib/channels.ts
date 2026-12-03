/**
 * WhatsApp and Instagram replies from the same knowledge as the website chat.
 *
 * The shop connects its own Meta app (Meta requires each business to do this): Welcly receives
 * messages at /api/channels/meta/{slug}, checks Meta's signature with the app secret, answers with
 * the same rules as the website (only the shop's pages, "I don't know" otherwise) and replies
 * through Meta's API with the shop's token. While the owner is chatting live, messages go to them.
 */
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Answer, Shop } from "./types";


export const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v21.0";

export type ChannelKind = "whatsapp" | "instagram";

export type IncomingMessage = {
  channel: ChannelKind;
  /** Meta's id for the message, used so a redelivered message is answered once. */
  id: string;
  /** The customer: a WhatsApp number or an Instagram-scoped user id. */
  from: string;
  /** The shop account it was sent to: WhatsApp phone number id or Instagram account id. */
  to: string;
  text: string;
};

/** Meta signs every webhook body with the app secret (X-Hub-Signature-256: sha256=<hex>). */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string) {
  if (!header || !appSecret) return false;
  const m = header.match(/^sha256=([a-f0-9]{64})$/i);
  if (!m) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  const given = Buffer.from(m[1], "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

type MetaPayload = {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        messages?: Array<{ id?: string; from?: string; type?: string; text?: { body?: string } }>;
      };
    }>;
    messaging?: Array<{
      sender?: { id?: string };
      recipient?: { id?: string };
      message?: { mid?: string; text?: string; is_echo?: boolean };
    }>;
  }>;
};

/** Text messages from customers in a WhatsApp or Instagram webhook. Everything else is ignored. */
export function parseMetaWebhook(payload: unknown): IncomingMessage[] {
  const p = (payload || {}) as MetaPayload;
  const out: IncomingMessage[] = [];
  for (const entry of p.entry || []) {
    if (p.object === "whatsapp_business_account") {
      for (const change of entry.changes || []) {
        if (change.field && change.field !== "messages") continue;
        const to = change.value?.metadata?.phone_number_id || "";
        for (const m of change.value?.messages || []) {
          const text = m.type === "text" ? (m.text?.body || "").trim() : "";
          if (m.id && m.from && to && text) out.push({ channel: "whatsapp", id: m.id, from: m.from, to, text: text.slice(0, 1000) });
        }
      }
    } else if (p.object === "instagram") {
      for (const ev of entry.messaging || []) {
        const msg = ev.message;
        // Echoes are the shop's own outgoing messages.
        if (!msg || msg.is_echo || !msg.mid || !ev.sender?.id) continue;
        const text = (msg.text || "").trim();
        const to = ev.recipient?.id || entry.id || "";
        if (text && to) out.push({ channel: "instagram", id: msg.mid, from: ev.sender.id, to, text: text.slice(0, 1000) });
      }
    }
  }
  return out;
}

/** Plain text for a chat app: the answer, then the page it came from. */
export function formatForChannel(answer: Pick<Answer, "content" | "sources">, channel: ChannelKind) {
  const limit = channel === "instagram" ? 1000 : 4096;
  const source = answer.sources?.find((s) => /^https?:\/\//i.test(s.url));
  const tail = source ? `\n\nSource: ${source.url.split("#")[0]}` : "";
  const body = answer.content.trim();
  return body.length + tail.length <= limit ? body + tail : `${body.slice(0, limit - tail.length - 1).trimEnd()}…${tail}`;
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Sends one text reply. Throws with a plain reason when Meta refuses it. */
export async function sendChannelText(
  conn: { channel: ChannelKind; accountId: string; token: string },
  to: string,
  text: string,
  fetchImpl: FetchLike = fetch,
) {
  const url =
    conn.channel === "whatsapp"
      ? `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(conn.accountId)}/messages`
      : `https://graph.instagram.com/${GRAPH_VERSION}/${encodeURIComponent(conn.accountId)}/messages`;
  const body =
    conn.channel === "whatsapp"
      ? { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body: text, preview_url: false } }
      : { recipient: { id: to }, message: { text } };
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${conn.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const j = (await res.json()) as { error?: { message?: string; code?: number } };
      detail = j.error?.message || "";
      // WhatsApp only allows free text within 24 hours of the customer's last message.
      if (j.error?.code === 131047 || /24 hour|re-engagement/i.test(detail))
        throw Object.assign(new Error("WhatsApp only allows replies within 24 hours of the customer’s last message."), { code: "window" });
    } catch (error) {
      if ((error as { code?: string }).code === "window") throw error;
    }
    throw Object.assign(new Error(`Meta refused the message (${res.status}).${detail ? ` ${detail}` : ""}`), { code: res.status === 401 || res.status === 403 ? "auth" : "send" });
  }
}

/** A random token the owner pastes into their Meta app's webhook settings. */
export function newVerifyToken() {
  return `welcly-${randomUUID().replace(/-/g, "")}`;
}

/** Which connection a message belongs to, or null when it is for an account this shop didn't connect. */
export function connectionFor(
  msg: IncomingMessage,
  secrets: { whatsapp?: { phone_number_id: string; token: string }; instagram?: { account_id: string; token: string } },
) {
  if (msg.channel === "whatsapp" && secrets.whatsapp?.phone_number_id === msg.to)
    return { channel: "whatsapp" as const, accountId: secrets.whatsapp.phone_number_id, token: secrets.whatsapp.token };
  if (msg.channel === "instagram" && secrets.instagram?.account_id === msg.to)
    return { channel: "instagram" as const, accountId: secrets.instagram.account_id, token: secrets.instagram.token };
  return null;
}

export type ChannelShop = Pick<Shop, "id" | "slug" | "name">;
