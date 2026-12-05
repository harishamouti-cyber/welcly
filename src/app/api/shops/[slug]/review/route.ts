import { z } from "zod";
import { getShop } from "@/lib/store";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import { markSetup } from "@/lib/setup";

export const runtime = "nodejs";

/** The owner has looked at the answers that changed at the last re-read: clear the list. */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await body(req, z.object({ clear: z.literal("answer_changes") }));
    await markSetup(shop, { answer_changes: [] });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
