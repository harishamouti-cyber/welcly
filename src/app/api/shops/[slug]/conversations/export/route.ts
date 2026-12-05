import { getShop } from "@/lib/store";
import { getConversationMessages, listConversations } from "@/lib/feature-store";
import { failure, HttpError, limited, requireOwner } from "@/lib/security";
import { toCsv } from "@/lib/csv";

export const runtime = "nodejs";
export const maxDuration = 60;

/** The latest conversations (up to 200) as CSV, one row per message, for the owner only. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await limited(req, `conversations-export:${shop.id}`, 10, 3600);
    const conversations = await listConversations(shop.id);
    const rows: Array<Array<string | boolean | null>> = [
      ["conversation_id", "started_at", "channel", "language", "needs_reply", "shopper_email", "message_at", "from", "message", "unanswered"],
    ];
    // A few at a time keeps the database calm on big inboxes.
    for (let i = 0; i < conversations.length; i += 10) {
      const batch = conversations.slice(i, i + 10);
      const threads = await Promise.all(batch.map((c) => getConversationMessages(c.id)));
      batch.forEach((c, j) => {
        for (const m of threads[j]) {
          rows.push([
            c.id,
            c.started_at,
            c.channel || "web",
            c.visitor_lang,
            c.needs_reply,
            c.handoff_email,
            m.created_at,
            m.role === "user" ? "shopper" : m.from_owner ? "owner" : "chatbot",
            m.content,
            Boolean(m.role === "user" && m.unknown),
          ]);
        }
      });
    }
    return new Response(toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-conversations.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
