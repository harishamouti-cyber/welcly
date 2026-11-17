import { getShop, getLeads } from "@/lib/store";
import { listBookings } from "@/lib/booking";
import {
  conversationStats,
  unansweredQuestions,
} from "@/lib/feature-store";
import { failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This Mae could not be found.");
    await requireOwner(shop);
    const [stats, missed, leads, bookings] = await Promise.all([
      conversationStats(shop.id),
      unansweredQuestions(shop.id),
      getLeads(shop.id),
      listBookings(shop.id),
    ]);
    return Response.json({
      conversations: stats.total,
      top_questions: stats.top,
      missed_questions: missed.length,
      leads: leads.length,
      bookings: bookings.length,
      messages_used: shop.message_count,
      plan: shop.plan || "draft",
    });
  } catch (error) {
    return failure(error);
  }
}
