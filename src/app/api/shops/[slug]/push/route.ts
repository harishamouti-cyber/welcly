import { z } from "zod";
import { getShop } from "@/lib/store";
import { body, failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import {
  pushConfigured,
  pushPublicKey,
  removePushSubscription,
  savePushSubscription,
  validPushEndpoint,
} from "@/lib/push";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ slug: string }> };

async function owned(ctx: Ctx) {
  const { slug } = await ctx.params;
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  await requireOwner(shop);
  return shop;
}

/** Whether phone notifications are available on this server, and the key a browser needs. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await owned(ctx);
    return Response.json({ configured: pushConfigured(), publicKey: pushConfigured() ? pushPublicKey() : null });
  } catch (error) {
    return failure(error);
  }
}

const subscription = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

/** This phone wants notifications for this chatbot. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    await limited(req, `push:${shop.id}`, 20, 3600);
    if (!pushConfigured()) throw new HttpError(503, "Phone notifications are not set up on this server yet.");
    const data = await body(req, subscription);
    if (!validPushEndpoint(data.endpoint)) throw new HttpError(400, "This browser's notification service is not supported.");
    await savePushSubscription(shop.id, { endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}

/** Stop notifying this phone. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    const data = await body(req, z.object({ endpoint: z.string().url().max(1000) }));
    await removePushSubscription(shop.id, data.endpoint);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
