import { z } from "zod";
import { getShop } from "@/lib/store";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { describePhoto, MAX_PHOTO_CHARS, validPhoto } from "@/lib/photo";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * A shopper attached a photo. The chat sends it here at once (before they press send), so it is
 * read while they type. Limits: 2 photos a minute and 6 a day per visitor, per shop.
 */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    if (shop.paused) throw new HttpError(409, "This chat is taking a break right now.");
    await Promise.all([
      limited(req, `photo:${shop.id}`, 2, 60),
      limited(req, `photo-d:${shop.id}`, 6, 86400),
    ]);
    const data = await body(req, z.object({ image: z.string().max(MAX_PHOTO_CHARS) }), MAX_PHOTO_CHARS + 1024);
    if (!validPhoto(data.image)) throw new HttpError(400, "Please send a JPEG, PNG or WebP photo.");
    const result = await describePhoto(shop, data.image);
    if (result.ok)
      return Response.json({ photo_id: result.photoId, description: result.description, cached: result.cached });
    return Response.json(
      {
        error:
          result.reason === "not-a-product"
            ? "I couldn’t see a product in that photo. Could you describe what you’re looking for?"
            : "I can’t look at photos right now. Please describe the item in words.",
        reason: result.reason,
      },
      { status: result.reason === "not-a-product" ? 422 : 503 },
    );
  } catch (error) {
    return failure(error);
  }
}
