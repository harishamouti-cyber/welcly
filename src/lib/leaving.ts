/**
 * Where shoppers left: the last question in chats that ended with no email, booking or order,
 * grouped by wording and most asked first, marked when the chatbot couldn't answer. The owner's
 * clearest list of answers that may be costing sales.
 */
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";
import { groupQuestions } from "./group-questions";
import { getConversationMessages, listConversations } from "./feature-store";

export type LeftAfter = { question: string; count: number; unanswered: number };

const ENDED_MS = 30 * 60 * 1000;

export function summariseLastQuestions(rows: Array<{ id: string; content: string; created_at: string; unknown: boolean }>): LeftAfter[] {
  const groups = groupQuestions(rows.filter((r) => r.content.trim().length >= 4));
  return groups
    .map((g) => ({
      question: g.question.replace(/\s*\[photo:[^\]]*\]$/, "").slice(0, 160),
      count: g.count,
      unanswered: g.items.filter((i) => i.unknown).length,
    }))
    .slice(0, 10);
}

export async function questionsBeforeLeaving(shopId: string, days = 30): Promise<LeftAfter[]> {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const endedBefore = new Date(Date.now() - ENDED_MS).toISOString();
  if (hasDatabase) {
    const db = adminDb();
    const { data: convs } = await db
      .from("shop_conversations")
      .select("id")
      .eq("shop_id", shopId)
      .is("handoff_email", null)
      .is("converted_at", null)
      .gte("last_at", since)
      .lte("last_at", endedBefore)
      .order("last_at", { ascending: false })
      .limit(500);
    const ids = (convs || []).map((c) => String(c.id));
    if (!ids.length) return [];
    const last = new Map<string, { id: string; content: string; created_at: string; unknown: boolean }>();
    for (let i = 0; i < ids.length; i += 100) {
      const { data: msgs } = await db
        .from("messages")
        .select("id,conversation_id,content,created_at,unknown")
        .eq("shop_id", shopId)
        .eq("role", "user")
        .in("conversation_id", ids.slice(i, i + 100))
        .order("created_at", { ascending: true });
      for (const m of msgs || [])
        last.set(String(m.conversation_id), { id: String(m.id), content: String(m.content || ""), created_at: String(m.created_at), unknown: Boolean(m.unknown) });
    }
    return summariseLastQuestions([...last.values()]);
  }
  const convs = (await listConversations(shopId)).filter(
    (c) => !c.handoff_email && !c.converted_at && c.last_at >= since && c.last_at <= endedBefore,
  );
  const rows = [];
  for (const c of convs.slice(0, 200)) {
    const m = (await getConversationMessages(c.id)).filter((x) => x.role === "user").at(-1);
    if (m) rows.push({ id: m.id, content: m.content, created_at: m.created_at, unknown: Boolean(m.unknown) });
  }
  return summariseLastQuestions(rows);
}
