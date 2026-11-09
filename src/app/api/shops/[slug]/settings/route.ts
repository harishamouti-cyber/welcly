import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This clerk could not be found.");
    await requireOwner(shop);
    const data = await body(
      req,
      z.object({
        name: z.string().trim().min(1).max(80),
        greeting: z.string().trim().min(1).max(300),
        unknown_reply: z.string().trim().min(1).max(300),
        brand_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        notify_email: z.union([z.email().max(254), z.literal("")]),
        visits_enabled: z
          .enum(["true", "false"])
          .transform((value) => value === "true"),
      }),
    );
    await updateShop(shop.id, {
      ...data,
      notify_email: data.notify_email || null,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
