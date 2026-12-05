import { getShop, getLeads } from "@/lib/store";
import { failure, HttpError, requireOwner } from "@/lib/security";
import { toCsv } from "@/lib/csv";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const leads = await getLeads(shop.id);
    const csv = toCsv([
      ["created_at", "email", "phone", "kind", "note", "notification_status"],
      ...leads.map((lead) => [
        lead.created_at,
        lead.email,
        lead.phone || "",
        lead.kind,
        lead.note,
        lead.notification_status,
      ]),
    ]);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-leads.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
