import { getShop } from "@/lib/store";
import { getConversation, getConversationMessages } from "@/lib/feature-store";
import { failure, HttpError } from "@/lib/security";
import { ownerIsLive } from "@/lib/live";

export const runtime = "nodejs";

/**
 * The visitor's open chat asks: has the shop team replied? Returns only the owner's replies after
 * `after`. The conversation id (random, held only by that visitor's browser) is the key; nothing
 * else about the conversation is returned.
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string; id: string }> }) {
  try {
    const { slug, id } = await ctx.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Not found.");
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "Not found.");
    const conversation = await getConversation(shop.id, id);
    if (!conversation) throw new HttpError(404, "Not found.");
    const after = new URL(req.url).searchParams.get("after") || "";
    const since = Number.isFinite(Date.parse(after)) ? after : "1970-01-01T00:00:00.000Z";
    const replies = (await getConversationMessages(id))
      .filter((m) => m.from_owner === true && m.created_at > since)
      .map((m) => ({ id: m.id, content: m.content, created_at: m.created_at }));
    return Response.json(
      { replies, owner_live: ownerIsLive(conversation.owner_active_at) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
