import { getShop, getLeads, messagesUsed } from "@/lib/store";
import { listBookings } from "@/lib/booking";
import { hasDatabase } from "@/lib/config";
import { adminDb } from "@/lib/supabase";
import {
  conversationStats,
  feedbackStats,
  unansweredQuestions,
} from "@/lib/feature-store";
import { failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";

async function exactCount(
  table: "leads" | "bookings" | "messages",
  shopId: string,
  extra?: { role?: string; unknown?: boolean },
) {
  let query = adminDb()
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("shop_id", shopId);
  if (extra?.role) query = query.eq("role", extra.role);
  if (extra?.unknown != null) query = query.eq("unknown", extra.unknown);
  const { count, error } = await query;
  if (error) throw new Error("The chatbot service is temporarily unavailable.");
  return count || 0;
}

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const [stats, feedback] = await Promise.all([
      conversationStats(shop.id),
      feedbackStats(shop.id),
    ]);
    const [missed, leads, bookings] = hasDatabase
      ? await Promise.all([
          exactCount("messages", shop.id, { role: "user", unknown: true }),
          exactCount("leads", shop.id),
          exactCount("bookings", shop.id),
        ])
      : await Promise.all([
          unansweredQuestions(shop.id).then((rows) => rows.length),
          getLeads(shop.id).then((rows) => rows.length),
          listBookings(shop.id).then((rows) => rows.length),
        ]);
    return Response.json({
      conversations: stats.total,
      top_questions: stats.top,
      missed_questions: missed,
      leads,
      bookings,
      messages_used: shop.message_count,
      account_messages_used: await messagesUsed(shop),
      plan: shop.plan || "draft",
      helpful: feedback.helpful,
      unhelpful: feedback.unhelpful,
    });
  } catch (error) {
    return failure(error);
  }
}
