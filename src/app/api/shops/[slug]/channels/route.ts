import { recordAudit } from "@/lib/audit";
import { z } from "zod";
import { getShop } from "@/lib/store";
import { body, failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { getShopSecrets, setShopSecret } from "@/lib/secrets";
import { markSetup } from "@/lib/setup";
import { appUrl } from "@/lib/config";
import { GRAPH_VERSION, newVerifyToken } from "@/lib/channels";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ slug: string }> };

async function owned(ctx: Ctx) {
  const { slug } = await ctx.params;
  const shop = await getShop(slug);
  if (!shop) throw new HttpError(404, "This chatbot could not be found.");
  await requireOwner(shop);
  return shop;
}

/** What the owner pastes into Meta, and what is connected. Tokens never leave the server. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const shop = await owned(ctx);
    let token = shop.setup?.meta_verify_token;
    if (!token) {
      token = newVerifyToken();
      await markSetup(shop, { meta_verify_token: token });
    }
    const secrets = await getShopSecrets(shop.id).catch(() => ({}) as Awaited<ReturnType<typeof getShopSecrets>>);
    return Response.json({
      callbackUrl: `${appUrl}/api/channels/meta/${shop.slug}`,
      verifyToken: token,
      appSecretSaved: Boolean(secrets.meta_app_secret),
      whatsapp: shop.setup?.channels?.whatsapp || null,
      instagram: shop.setup?.channels?.instagram || null,
    });
  } catch (error) {
    return failure(error);
  }
}

/** Check a token with Meta before saving it. Returns a name to show, or a plain reason. */
async function checkWithMeta(channel: "whatsapp" | "instagram", accountId: string, token: string) {
  const url =
    channel === "whatsapp"
      ? `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(accountId)}?fields=display_phone_number,verified_name`
      : `https://graph.instagram.com/${GRAPH_VERSION}/me?fields=user_id,username`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
  const data = (await res.json().catch(() => ({}))) as {
    display_phone_number?: string;
    verified_name?: string;
    user_id?: string | number;
    username?: string;
    error?: { message?: string };
  };
  if (!res.ok) throw new HttpError(400, `Meta didn’t accept that: ${data.error?.message || `error ${res.status}`}`);
  if (channel === "whatsapp") return `${data.verified_name || "WhatsApp"} ${data.display_phone_number || ""}`.trim();
  if (String(data.user_id || "") !== accountId)
    throw new HttpError(400, `That token belongs to Instagram account ${data.user_id || "unknown"}, not ${accountId}.`);
  return `@${data.username || accountId}`;
}

export async function PUT(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    await limited(req, `channels:${shop.id}`, 15, 3600);
    const data = await body(
      req,
      z.object({
        channel: z.enum(["whatsapp", "instagram"]),
        account_id: z.string().trim().regex(/^\d{5,25}$/, "Use the numeric id from Meta."),
        token: z.string().trim().min(20).max(1000),
        app_secret: z.string().trim().regex(/^[a-f0-9]{32}$/i, "The app secret is 32 letters and numbers.").optional(),
      }),
    );
    const secrets = await getShopSecrets(shop.id);
    if (!data.app_secret && !secrets.meta_app_secret)
      throw new HttpError(400, "Add your Meta app secret (App settings › Basic) so Welcly can check messages really come from Meta.");
    const label = await checkWithMeta(data.channel, data.account_id, data.token);
    if (data.app_secret) await setShopSecret(shop.id, "meta_app_secret", data.app_secret);
    if (data.channel === "whatsapp")
      await setShopSecret(shop.id, "whatsapp", { phone_number_id: data.account_id, token: data.token });
    else await setShopSecret(shop.id, "instagram", { account_id: data.account_id, token: data.token });
    await markSetup(shop, { channels: { ...(shop.setup?.channels || {}), [data.channel]: label } });
    await recordAudit(shop, "channel.connected", { channel: data.channel, account: label });
    return Response.json({ ok: true, channel: data.channel, label });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    sameOrigin(req);
    const shop = await owned(ctx);
    const data = await body(req, z.object({ channel: z.enum(["whatsapp", "instagram"]) }));
    await setShopSecret(shop.id, data.channel, null);
    await markSetup(shop, { channels: { ...(shop.setup?.channels || {}), [data.channel]: null } });
    await recordAudit(shop, "channel.disconnected", { channel: data.channel });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
