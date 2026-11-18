import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getShop } from "@/lib/store";
import { saveFeedback } from "@/lib/feature-store";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/** Visitor says whether an answer helped. One row per click. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await limited(req, `feedback:${shop.id}`, 30, 3600);
    const data = await body(
      req,
      z.object({
        helpful: z.boolean(),
        message_id: z.string().uuid().optional(),
        conversation_id: z.string().uuid().optional(),
      }),
    );
    await saveFeedback({
      id: randomUUID(),
      shop_id: shop.id,
      message_id: data.message_id || null,
      conversation_id: data.conversation_id || null,
      helpful: data.helpful,
      created_at: new Date().toISOString(),
    });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
