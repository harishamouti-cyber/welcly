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
    const { email, note, when, kind } = await body(
      req,
      z.object({
        email: z.email().max(254),
        note: z.string().trim().max(1000).default(""),
        when: z.string().trim().max(120).default(""),
        kind: z.enum(["email", "visit"]).default("email"),
        consent: z.literal(true, {
          error: "Please agree to be contacted about your question.",
        }),
      }),
    );
    if (kind === "visit" && !shop.visits_enabled)
      throw new HttpError(400, "This shop is not taking visit requests.");
    if (kind === "visit" && when.length < 2)
      throw new HttpError(400, "Please share a preferred day or time.");
    const lead: Lead = {
      id: randomUUID(),
      shop_id: shop.id,
      email,
      kind,
      note:
        kind === "visit"
          ? [`Preferred time: ${when}`, note]
              .filter(Boolean)
              .join("\n")
              .slice(0, 1000)
          : note,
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
