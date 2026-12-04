import { recordAudit } from "@/lib/audit";
import { randomUUID } from "node:crypto";
import { getShopSecrets } from "@/lib/secrets";
import { sendChannelText } from "@/lib/channels";
import { z } from "zod";
import { translateOwnerReply } from "@/lib/answers";
import { getShop } from "@/lib/store";
import {
  addKnowledgeDoc,
  getConversation,
  getConversationMessages,
  saveConversationMessages,
  touchConversation,
} from "@/lib/feature-store";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Closed-loop merchant inbox reply:
 * 1) Records the owner's reply in the conversation audit log.
 * 2) Optionally emails the shopper directly (when Resend is configured and handoff_email exists).
 * 3) Optionally saves the Q&A straight into the chatbot's grounded knowledge base.
 * 4) Marks the conversation resolved (needs_reply = false).
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ slug: string; id: string }> },
) {
  try {
    sameOrigin(req);
    const { slug, id } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);

    const conversation = await getConversation(shop.id, id);
    if (!conversation) throw new HttpError(404, "Conversation not found.");

    const data = await body(
      req,
      z
        .object({
          reply: z.string().trim().min(1).max(2000).optional(),
          content: z.string().trim().min(1).max(2000).optional(),
          save_to_knowledge: z.boolean().optional(),
          send_email: z.boolean().optional(),
          translate: z.boolean().optional(),
        })
        .refine((v) => Boolean(v.reply || v.content), {
          message: "Reply text is required.",
        }),
    );

    const replyText = (data.reply || data.content || "").trim();
    // In the shopper's language: the owner writes in theirs, the shopper reads in theirs.
    const shopperText = (await getConversationMessages(id))
      .filter((m) => m.role === "user")
      .slice(-3)
      .map((m) => m.content)
      .join("\n");
    const translated = data.translate === false ? null : await translateOwnerReply(shop, replyText, shopperText).catch(() => null);
    const sentText = translated?.text || replyText;
    // A WhatsApp or Instagram conversation: the reply goes out on that app, first. If Meta refuses
    // it (for example WhatsApp's 24-hour rule), nothing is saved and the owner sees why.
    if (conversation.channel === "whatsapp" || conversation.channel === "instagram") {
      const secrets = await getShopSecrets(shop.id);
      const conn =
        conversation.channel === "whatsapp" && secrets.whatsapp
          ? { channel: "whatsapp" as const, accountId: secrets.whatsapp.phone_number_id, token: secrets.whatsapp.token }
          : conversation.channel === "instagram" && secrets.instagram
            ? { channel: "instagram" as const, accountId: secrets.instagram.account_id, token: secrets.instagram.token }
            : null;
      if (!conn || !conversation.channel_user)
        throw new HttpError(400, `${conversation.channel === "whatsapp" ? "WhatsApp" : "Instagram"} is no longer connected. Reconnect it in Settings to reply.`);
      try {
        await sendChannelText(conn, conversation.channel_user, sentText);
      } catch (error) {
        throw new HttpError(400, error instanceof Error ? error.message : "Meta refused the message.");
      }
    }
    const shouldSaveKnowledge = data.save_to_knowledge ?? Boolean(data.reply);
    const shouldSendEmail = data.send_email ?? Boolean(data.reply);

    await saveConversationMessages([
      {
        id: randomUUID(),
        shop_id: shop.id,
        role: "assistant",
        content: sentText,
        created_at: new Date().toISOString(),
        conversation_id: id,
        unknown: false,
        // Shown in the visitor's open chat as the shop team, live.
        from_owner: true,
      },
    ]);

    let savedDocId: string | null = null;
    if (shouldSaveKnowledge && replyText.length >= 3) {
      // The visitor's latest question is the one this reply answers.
      const lastAsked = (await getConversationMessages(id))
        .filter((m) => m.role === "user")
        .at(-1)?.content;
      const question = (lastAsked || conversation.preview || "Shopper question").trim();
      const doc = await addKnowledgeDoc({
        shopId: shop.id,
        kind: "qa",
        title: question.slice(0, 160),
        // Just the answer: the knowledge store adds the "Q:/A:" framing itself.
        content: replyText,
      });
      savedDocId = doc.id;
    }

    let emailSent = false;
    let emailStatus: "sent" | "unconfigured" | "skipped" | "failed" = "skipped";
    if (shouldSendEmail && conversation.handoff_email) {
      if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: process.env.EMAIL_FROM,
              to: [conversation.handoff_email],
              ...(shop.notify_email ? { reply_to: shop.notify_email } : {}),
              subject: `Re: ${conversation.preview.slice(0, 80) || shop.name}`,
              text: [sentText, "", `— ${shop.name}`, shop.site_url].join("\n"),
            }),
            signal: AbortSignal.timeout(8000),
          });
          emailSent = response.ok;
          emailStatus = response.ok ? "sent" : "failed";
        } catch {
          emailStatus = "failed";
        }
      } else {
        emailStatus = "unconfigured";
      }
    }

    // The owner is now in the chat: for the next few minutes the chatbot steps aside.
    await touchConversation(conversation.id, {
      needs_reply: false,
      owner_active_at: new Date().toISOString(),
    });

    await recordAudit(shop, "reply.sent", { conversation_id: id, emailed: emailSent, saved_as_answer: Boolean(savedDocId) });
    return Response.json({
      translated_to: translated?.lang || null,
      ok: true,
      resolved: true,
      saved_doc_id: savedDocId,
      email_sent: emailSent,
      email_status: emailStatus,
    });
  } catch (error) {
    return failure(error);
  }
}
