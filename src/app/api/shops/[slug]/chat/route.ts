import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getShop, getPages, consumeMessage, saveMessages } from "@/lib/store";
import { answerQuestion } from "@/lib/answers";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
export const runtime = "nodejs";
export const maxDuration = 30;
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This clerk could not be found.");
    await limited(req, `chat:${shop.id}`, 20, 60);
    await limited(req, `shop-total:${shop.id}`, 200, 3600);
    const { message } = await body(
      req,
      z.object({ message: z.string().trim().min(1).max(1000) }),
    );
    if (!(await consumeMessage(shop.id)))
      throw new HttpError(
        429,
        "This shop has reached its monthly message allowance. Please contact the shop through its website.",
      );
    const answer = await answerQuestion(shop, await getPages(shop.id), message);
    await saveMessages([
      {
        id: randomUUID(),
        shop_id: shop.id,
        role: "user",
        content: message,
        created_at: new Date().toISOString(),
        unknown: answer.unknown,
      },
      {
        id: randomUUID(),
        shop_id: shop.id,
        role: "assistant",
        content: answer.content,
        created_at: new Date().toISOString(),
        unknown: answer.unknown,
      },
    ]);
    return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
