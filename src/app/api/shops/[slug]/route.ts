import { authClient } from "@/lib/supabase";
import { deleteChatbot, getShop } from "@/lib/store";
import { failure, HttpError, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/**
 * Deletes one chatbot (its pages, chunks, leads, bookings and messages
 * cascade). Only the signed-in owner can do this, not team members, so a
 * shop can free a slot on its plan.
 */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const chatbot = await getShop(slug);
    if (!chatbot) throw new HttpError(404, "This chatbot could not be found.");
    const client = await authClient();
    const user = client ? (await client.auth.getUser()).data.user : null;
    if (!user || !chatbot.owner_id || chatbot.owner_id !== user.id)
      throw new HttpError(403, "Only the owner can delete this chatbot.");
    await deleteChatbot(chatbot.id);
    return Response.json({ ok: true, deleted: slug });
  } catch (error) {
    return failure(error);
  }
}
