import { recordAudit } from "@/lib/audit";
import { randomBytes } from "node:crypto";
import { getShop, updateShop } from "@/lib/store";
import { failure, HttpError, hash, requireOwner, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/** Mint a shop API key. The full token is returned once. */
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
    const token = `wlc_${randomBytes(24).toString("base64url")}`;
    const prefix = token.slice(0, 12);
    await updateShop(shop.id, { api_key_hash: hash(token), api_key_prefix: prefix });
    await recordAudit(shop, "apikey.created", { prefix });
    return Response.json({ token, prefix });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await updateShop(shop.id, { api_key_hash: null, api_key_prefix: null });
    await recordAudit(shop, "apikey.revoked");
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
