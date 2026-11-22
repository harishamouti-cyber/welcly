import { getShop } from "@/lib/store";
import { failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { runTests } from "@/lib/answer-tests";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await limited(req, `tests:${shop.id}`, 20, 3600);
    const tests = await runTests(shop);
    return Response.json({
      tests,
      passed: tests.filter((t) => t.last_status === "pass").length,
      total: tests.length,
    });
  } catch (error) {
    return failure(error);
  }
}
