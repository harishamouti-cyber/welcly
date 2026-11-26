import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getShop } from "@/lib/store";
import {
  getConversation,
  saveConversationMessages,
  touchConversation,
} from "@/lib/feature-store";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/** Owner takes over a conversation. The note is stored as the shop's reply. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string; id: string }> },
) {
  try {
    sameOrigin(req);
    const { slug, id } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const conversation = await getConversation(shop.id, id);
    if (!conversation) throw new HttpError(404, "That conversation is not on this shop.");
    const data = await body(
      req,
      z.object({ content: z.string().trim().min(1).max(2000) }),
    );
    await saveConversationMessages([
      {
        id: randomUUID(),
        shop_id: shop.id,
        role: "assistant",
        content: data.content,
        created_at: new Date().toISOString(),
        conversation_id: id,
        unknown: false,
      },
    ]);
    await touchConversation(id, { needs_reply: false, preview: data.content.slice(0, 160) });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
