import { z } from "zod";
import { getShop } from "@/lib/store";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";
import { addTest, deleteTest, listTests } from "@/lib/answer-tests";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ slug: string }> };

async function owned(ctx: Ctx) {
  const { slug } = await ctx.params;
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  await requireOwner(shop);
  return shop;
}

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const shop = await owned(ctx);
    return Response.json({ tests: await listTests(shop.id) });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    const data = await body(
      req,
      z.object({
        question: z.string().trim().min(3).max(300),
        expect: z.string().trim().max(200).default(""),
        expect_unknown: z.boolean().default(false),
      }),
    );
    const test = await addTest({
      shopId: shop.id,
      question: data.question,
      expect: data.expect,
      expectUnknown: data.expect_unknown,
    });
    return Response.json({ ok: true, test }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    const data = await body(req, z.object({ id: z.string().uuid() }));
    await deleteTest(shop.id, data.id);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
