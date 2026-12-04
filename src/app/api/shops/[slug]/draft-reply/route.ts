import { z } from "zod";
import { getPages, getShop } from "@/lib/store";
import { answerQuestion } from "@/lib/answers";
import { emailDraft, emailQuestion } from "@/lib/email-draft";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";

/**
 * Owner pastes a customer's email; Welcly drafts a reply from the shop's own pages only.
 * Nothing is sent: the owner edits and sends it from their own inbox.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const data = await body(req, z.object({ email: z.string().trim().min(3).max(8000) }));
    const question = emailQuestion(data.email);
    if (question.length < 3) throw new HttpError(400, "Paste the customer’s message.");
    const answer = await answerQuestion(shop, await getPages(shop.id), question);
    return Response.json({
      draft: emailDraft(answer, shop.name),
      sources: (answer.sources || []).slice(0, 4),
      unknown: Boolean(answer.unknown),
    });
  } catch (error) {
    return failure(error);
  }
}
