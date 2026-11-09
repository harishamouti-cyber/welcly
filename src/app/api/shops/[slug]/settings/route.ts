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
        brand_locked: z
          .enum(["true", "false"])
          .optional()
          .transform((value) => value === "true"),
        logo_url: z
          .string()
          .trim()
          .max(2000)
          .optional()
          .transform((value) => value || null),
        brand_font: z
          .string()
          .trim()
          .max(80)
          .optional()
          .transform((value) => value || null),
      }),
    );
    await updateShop(shop.id, {
      name: data.name,
      greeting: data.greeting,
      unknown_reply: data.unknown_reply,
      brand_color: data.brand_color,
      visits_enabled: data.visits_enabled,
      notify_email: data.notify_email || null,
      brand_locked: data.brand_locked ?? shop.brand_locked ?? false,
      logo_url: data.logo_url ?? shop.logo_url ?? null,
      brand_font: data.brand_font ?? shop.brand_font ?? null,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
