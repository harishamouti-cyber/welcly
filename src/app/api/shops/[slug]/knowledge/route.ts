import { recordAudit } from "@/lib/audit";
import { z } from "zod";
import { getShop } from "@/lib/store";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import {
  addKnowledgeDoc,
  deleteKnowledgeDoc,
  listKnowledge,
} from "@/lib/feature-store";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    return Response.json({ docs: await listKnowledge(shop.id) });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const data = await body(
      req,
      z.object({
        kind: z.enum(["text", "pdf", "qa"]),
        title: z.string().trim().min(1).max(160),
        content: z.string().trim().min(8).max(100000),
      }),
    );
    const doc = await addKnowledgeDoc({
      shopId: shop.id,
      kind: data.kind,
      title: data.title,
      content: data.content,
    });
    await recordAudit(shop, "knowledge.added", { kind: data.kind, title: data.title });
    return Response.json({ ok: true, doc }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const data = await body(req, z.object({ id: z.string().uuid() }));
    await deleteKnowledgeDoc(shop.id, data.id);
    await recordAudit(shop, "knowledge.deleted", { id: data.id });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
