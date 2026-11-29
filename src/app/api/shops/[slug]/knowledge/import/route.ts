import { z } from "zod";
import { getShop } from "@/lib/store";
import { addKnowledgeDoc } from "@/lib/feature-store";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";
import { parseBulkQa } from "@/lib/qa-import";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const { raw } = await body(
      req,
      z.object({
        raw: z.string().trim().min(5).max(80_000),
      }),
    );
    const pairs = parseBulkQa(raw);
    if (!pairs.length) {
      throw new HttpError(
        400,
        'No Q&A pairs found. Use CSV ("question,answer") or "Q: ... / A: ..." blocks.',
      );
    }
    for (const pair of pairs) {
      await addKnowledgeDoc({
        shopId: shop.id,
        kind: "qa",
        title: pair.question.slice(0, 120),
        content: `Q: ${pair.question}\nA: ${pair.answer}`,
      });
    }
    return Response.json({ ok: true, imported: pairs.length });
  } catch (error) {
    return failure(error);
  }
}
