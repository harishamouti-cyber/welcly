import { after } from "next/server";
import { getShop } from "@/lib/store";
import { getShopSecrets } from "@/lib/secrets";
import { parseMetaWebhook, verifyMetaSignature } from "@/lib/channels";
import { handleChannelMessage } from "@/lib/channel-reply";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 60;

type Ctx = { params: Promise<{ slug: string }> };

/** Meta checks the webhook once: it must echo hub.challenge when the verify token matches. */
export async function GET(req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const url = new URL(req.url);
  const shop = await getShop(slug).catch(() => null);
  const expected = shop?.setup?.meta_verify_token;
  if (
    shop &&
    expected &&
    url.searchParams.get("hub.mode") === "subscribe" &&
    url.searchParams.get("hub.verify_token") === expected
  ) {
    return new Response(url.searchParams.get("hub.challenge") || "", {
      headers: { "Content-Type": "text/plain" },
    });
  }
  return new Response("Forbidden", { status: 403 });
}

/**
 * Messages from WhatsApp and Instagram. Only calls signed with this shop's Meta app secret are
 * accepted. Meta gets its 200 at once; the answers are sent right after.
 */
export async function POST(req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const raw = await req.text();
  const shop = await getShop(slug).catch(() => null);
  if (!shop) return new Response("Not found", { status: 404 });
  const secrets = await getShopSecrets(shop.id).catch(() => ({}) as Awaited<ReturnType<typeof getShopSecrets>>);
  if (!secrets.meta_app_secret || !verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), secrets.meta_app_secret)) {
    logEvent("channel", { shop: slug, ok: false, reason: "bad signature" });
    return new Response("Invalid signature", { status: 401 });
  }
  let payload: unknown = null;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const messages = parseMetaWebhook(payload).slice(0, 20);
  if (messages.length) {
    const work = async () => {
      for (const msg of messages) await handleChannelMessage(shop, secrets, msg);
    };
    try {
      after(work);
    } catch {
      void work();
    }
  }
  return Response.json({ ok: true, received: messages.length });
}
