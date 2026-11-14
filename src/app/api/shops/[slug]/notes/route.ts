import { z } from "zod";
import { getShop, saveOwnerNotes } from "@/lib/store";
import { OWNER_NOTES_MAX } from "@/lib/types";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This clerk could not be found.");
    await requireOwner(shop);
    const { notes } = await body(
      req,
      z.object({ notes: z.string().max(OWNER_NOTES_MAX) }),
    );
    await saveOwnerNotes(shop.id, notes);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
