import { z } from "zod";
import { getShop, savePastedContent } from "@/lib/store";
import { PASTED_MAX } from "@/lib/types";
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
    const { content } = await body(
      req,
      z.object({ content: z.string().max(PASTED_MAX) }),
    );
    await savePastedContent(shop.id, content);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
