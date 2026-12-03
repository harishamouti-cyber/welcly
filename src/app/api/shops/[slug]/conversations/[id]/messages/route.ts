import { getShop } from "@/lib/store";
import { getConversation, getConversationMessages } from "@/lib/feature-store";
import { failure, HttpError, requireOwner } from "@/lib/security";

export const runtime = "nodejs";

/** Studio's live view of one conversation: every message after `after`. Owner only. */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string; id: string }> }) {
  try {
    const { slug, id } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const conversation = await getConversation(shop.id, id);
    if (!conversation) throw new HttpError(404, "Conversation not found.");
    const after = new URL(req.url).searchParams.get("after") || "";
    const since = Number.isFinite(Date.parse(after)) ? after : "1970-01-01T00:00:00.000Z";
    const messages = (await getConversationMessages(id)).filter((m) => m.created_at > since);
    return Response.json({ messages }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
