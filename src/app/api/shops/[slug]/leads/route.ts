import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getShop, saveLead } from "@/lib/store";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { notifyOwner } from "@/lib/notify";
import type { Lead } from "@/lib/types";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This clerk could not be found.");
    await limited(req, `lead:${shop.id}`, 5, 3600);
    const { email, note } = await body(
      req,
      z.object({
        email: z.email().max(254),
        note: z.string().trim().max(1000).default(""),
        consent: z.literal(true, {
          error: "Please agree to be contacted about your question.",
        }),
      }),
    );
    const lead: Lead = {
      id: randomUUID(),
      shop_id: shop.id,
      email,
      note,
      created_at: new Date().toISOString(),
      notification_status: "pending",
    };
    await saveLead(lead);
    await notifyOwner(shop, lead);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
