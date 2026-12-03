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
import { inviteMember, listMembers, removeMember } from "@/lib/feature-store";
import { notifyInvite } from "@/lib/notify";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    return Response.json({ members: await listMembers(shop.id) });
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
      z.object({ email: z.email().max(254) }),
    );
    const member = await inviteMember(shop.id, data.email);
    await notifyInvite(shop, data.email);
    await recordAudit(shop, "member.invited", { email: member.email });
    return Response.json({ ok: true, member }, { status: 201 });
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
    await removeMember(shop.id, data.id);
    await recordAudit(shop, "member.removed", { member_id: data.id });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
