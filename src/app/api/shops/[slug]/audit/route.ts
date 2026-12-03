import { z } from "zod";
import { getShop } from "@/lib/store";
import { body, failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { recordAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** Records owner actions that happen in the browser (turning two-step login on or off). */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await limited(req, `audit:${shop.id}`, 20, 3600);
    const data = await body(req, z.object({ action: z.enum(["security.2fa_on", "security.2fa_off"]) }));
    await recordAudit(shop, data.action);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
