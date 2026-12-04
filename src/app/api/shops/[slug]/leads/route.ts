import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getShop, saveLead, updateShop } from "@/lib/store";
import { addWatch, watchedProduct } from "@/lib/restock";
import { checkReturnOrder } from "@/lib/returns";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { notifyOwner } from "@/lib/notify";
import { notifyOwnerPhones } from "@/lib/push";
import { appUrl } from "@/lib/config";
import { dispatchShopEvent } from "@/lib/hooks";
import {
  getConversation,
  getConversationMessages,
  touchConversation,
} from "@/lib/feature-store";
import { botName, type Lead } from "@/lib/types";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await limited(req, `lead:${shop.id}`, 5, 3600);
    const { email, phone, note, when, kind, conversation_id, page_url, transcript, restock } =
      await body(
        req,
        z.object({
          email: z.email().max(254),
          phone: z.string().trim().max(40).optional(),
          note: z.string().trim().max(1000).default(""),
          when: z.string().trim().max(120).default(""),
          kind: z.enum(["email", "visit", "handoff"]).default("email"),
          conversation_id: z.string().uuid().optional(),
          page_url: z.string().trim().max(500).optional(),
          transcript: z.string().trim().max(2000).optional(),
          restock: z
            .object({
              url: z.string().trim().max(500),
              title: z.string().trim().max(200),
              option: z.string().trim().max(80).optional(),
            })
            .optional(),
          consent: z.literal(true, {
            error: "Please agree to be contacted about your question.",
          }),
        }),
      );
    if (kind !== "visit" && shop.leads_enabled === false)
      throw new HttpError(400, "This chatbot is not collecting emails.");
    if (kind === "visit" && shop.booking_enabled === false)
      throw new HttpError(400, "This shop is not taking visit requests.");
    if (kind === "visit" && !shop.visits_enabled)
      throw new HttpError(400, "This shop is not taking visit requests.");
    if (kind === "visit" && when.length < 2)
      throw new HttpError(400, "Please share a preferred day or time.");
    let safeTranscript = transcript || "";
    if (!safeTranscript && conversation_id) {
      const conv = await getConversation(shop.id, conversation_id);
      if (conv) {
        const msgs = await getConversationMessages(conversation_id);
        const name = botName(shop);
        safeTranscript = msgs
          .slice(-6)
          .map((m) => `${m.role === "user" ? "Shopper" : name}: ${m.content.slice(0, 220)}`)
          .join("\n")
          .slice(0, 1600);
      }
    }
    const cleanPageUrl =
      page_url && /^https?:\/\//i.test(page_url) ? page_url.slice(0, 300) : "";
    const orderCheck = kind === "handoff" ? await checkReturnOrder(shop, note, email) : null;
    // Only the shop's own catalog products can be watched for a back-in-stock email.
    const watched =
      restock && kind === "email" ? watchedProduct(restock.url, shop.catalog || []) : null;
    const watchOption = watched && restock?.option ? restock.option : undefined;
    const composedNote = [
      watched
        ? `Back-in-stock request: ${watched.title}${watchOption ? ` (${watchOption})` : ""}`
        : "",
      kind === "visit" ? `Preferred time: ${when}` : "",
      orderCheck || "",
      note,
      cleanPageUrl ? `Page: ${cleanPageUrl}` : "",
      safeTranscript ? `Transcript:\n${safeTranscript}` : "",
    ]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 1000);
    const lead: Lead = {
      id: randomUUID(),
      shop_id: shop.id,
      email,
      phone: phone || null,
      kind,
      note: composedNote,
      created_at: new Date().toISOString(),
      notification_status: "pending",
    };
    await saveLead(lead);
    if (watched)
      await updateShop(shop.id, {
        setup: {
          ...(shop.setup || {}),
          restock: addWatch(shop.setup?.restock, {
            lead: lead.id,
            url: watched.url,
            title: watched.title,
            ...(watchOption ? { option: watchOption } : {}),
            at: lead.created_at,
          }),
        },
      });
    await notifyOwner(shop, lead, {
      pageUrl: cleanPageUrl || undefined,
      transcript: safeTranscript || undefined,
    });
    void dispatchShopEvent(shop, "lead.created", {
      lead_id: lead.id,
      kind: lead.kind,
      email: lead.email,
      page_url: cleanPageUrl || null,
      transcript: safeTranscript || null,
    });
    if (conversation_id) {
      await touchConversation(conversation_id, {
        needs_reply: true,
        handoff_email: email,
        handoff_note: lead.note,
      });
    }
    // Buzz the owner's phone: someone is waiting, with a link straight to the conversation.
    await notifyOwnerPhones(shop.id, {
      title:
        kind === "handoff"
          ? `${shop.name}: a visitor wants a person`
          : kind === "visit"
            ? `${shop.name}: visit request`
            : `${shop.name}: new email lead`,
      body: (lead.note || email).slice(0, 160),
      url: conversation_id
        ? `${appUrl}/dashboard/${shop.slug}/conversations/${conversation_id}`
        : `${appUrl}/dashboard/${shop.slug}/leads`,
      tag: conversation_id || lead.id,
    }).catch(() => 0);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
