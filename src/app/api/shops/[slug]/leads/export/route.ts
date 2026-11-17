import { getShop, getLeads } from "@/lib/store";
import { failure, HttpError, requireOwner } from "@/lib/security";

function cell(value: string | null | undefined) {
  const text = value || "";
  return `"${text.replace(/"/g, '""')}"`;
}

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
    const lines = [
      ["created_at", "email", "phone", "kind", "note", "notification_status"].join(","),
      ...leads.map((lead) =>
        [
          lead.created_at,
          lead.email,
          lead.phone || "",
          lead.kind,
          lead.note,
          lead.notification_status,
        ]
          .map(cell)
          .join(","),
      ),
    ];
    return new Response(lines.join("\n"), {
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
