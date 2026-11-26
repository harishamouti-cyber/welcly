import { shopFromBearer } from "@/lib/api-auth";
import { getLeads } from "@/lib/store";
import { failure } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const shop = await shopFromBearer(req);
    const leads = await getLeads(shop.id);
    return Response.json({
      leads: leads.map((lead) => ({
        id: lead.id,
        email: lead.email,
        phone: lead.phone || null,
        kind: lead.kind,
        note: lead.note,
        created_at: lead.created_at,
      })),
    });
  } catch (error) {
    return failure(error);
  }
}
