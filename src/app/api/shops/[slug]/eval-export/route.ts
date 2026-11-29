import { getShop } from "@/lib/store";
import { listTests } from "@/lib/answer-tests";
import { unansweredQuestions } from "@/lib/feature-store";
import { failure, HttpError, requireOwner } from "@/lib/security";
import { anonymizeQuestion } from "@/lib/qa-import";

export const runtime = "nodejs";

/** Exports anonymized unanswered questions + saved answer tests as an eval regression JSON. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const [tests, missed] = await Promise.all([
      listTests(shop.id),
      unansweredQuestions(shop.id),
    ]);
    const payload = {
      exported_at: new Date().toISOString(),
      shop: shop.name,
      site_url: shop.site_url,
      cases: [
        ...tests.map((t) => ({
          question: anonymizeQuestion(t.question),
          expect_unknown: t.expect_unknown,
          expect_contains: t.expect_unknown ? null : t.expect,
          source: "answer_test",
        })),
        ...missed.slice(0, 50).map((m) => ({
          question: anonymizeQuestion(String(m.content || "")),
          expect_unknown: true,
          expect_contains: null,
          source: "unanswered_visitor_question",
        })),
      ],
    };
    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="welcly-${shop.slug}-evals.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
