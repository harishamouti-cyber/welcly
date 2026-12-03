/**
 * Phone notifications for shop owners (Web Push). The owner taps "Notify me on this phone" in
 * Studio once; after that, a visitor asking for a person, or writing while the owner is chatting,
 * buzzes their phone with a link straight to the conversation.
 *
 * Needs three server settings (VAPID keys, made once):
 *   WELCLY_VAPID_PUBLIC_KEY, WELCLY_VAPID_PRIVATE_KEY, WELCLY_VAPID_SUBJECT (mailto:you@…)
 * Without them every call here is a quiet no-op and email notifications still work.
 */
import { randomUUID } from "node:crypto";
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";
import { logEvent } from "./log";

export type PushSubscriptionRow = {
  id: string;
  shop_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
};

export function pushPublicKey() {
  return process.env.WELCLY_VAPID_PUBLIC_KEY?.trim() || null;
}

export function pushConfigured() {
  return Boolean(
    pushPublicKey() &&
      process.env.WELCLY_VAPID_PRIVATE_KEY?.trim() &&
      /^(mailto:|https:\/\/)/.test(process.env.WELCLY_VAPID_SUBJECT?.trim() || ""),
  );
}

/** Browser push services only. Anything else is refused, so this can't be used to call other servers. */
export function validPushEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return (
      u.protocol === "https:" &&
      /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com)$/i.test(
        u.hostname,
      )
    );
  } catch {
    return false;
  }
}

// Local development keeps subscriptions in memory.
const g = globalThis as typeof globalThis & { __welclyPush?: PushSubscriptionRow[] };
const memory = (g.__welclyPush ||= []);

export async function savePushSubscription(
  shopId: string,
  sub: { endpoint: string; p256dh: string; auth: string },
) {
  const row: PushSubscriptionRow = {
    id: randomUUID(),
    shop_id: shopId,
    endpoint: sub.endpoint,
    p256dh: sub.p256dh,
    auth: sub.auth,
    created_at: new Date().toISOString(),
  };
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("push_subscriptions")
      .upsert(row, { onConflict: "endpoint" });
    if (error) throw new Error("Could not save this phone for notifications.");
    return;
  }
  const i = memory.findIndex((r) => r.endpoint === sub.endpoint);
  if (i >= 0) memory.splice(i, 1);
  memory.push(row);
}

export async function removePushSubscription(shopId: string, endpoint: string) {
  if (hasDatabase) {
    await adminDb().from("push_subscriptions").delete().eq("shop_id", shopId).eq("endpoint", endpoint);
    return;
  }
  const i = memory.findIndex((r) => r.shop_id === shopId && r.endpoint === endpoint);
  if (i >= 0) memory.splice(i, 1);
}

async function subscriptionsFor(shopId: string): Promise<PushSubscriptionRow[]> {
  if (hasDatabase) {
    const { data } = await adminDb()
      .from("push_subscriptions")
      .select("*")
      .eq("shop_id", shopId)
      .limit(20);
    return (data as PushSubscriptionRow[] | null) || [];
  }
  return memory.filter((r) => r.shop_id === shopId);
}

/**
 * Sends one notification to every phone the owner turned on. Never throws. Expired phones
 * (the push service answers 404 or 410) are removed.
 */
export async function notifyOwnerPhones(
  shopId: string,
  message: { title: string; body: string; url: string; tag?: string },
): Promise<number> {
  if (!pushConfigured()) return 0;
  const subs = await subscriptionsFor(shopId).catch(() => []);
  if (!subs.length) return 0;
  const webpush = (await import("web-push")).default;
  webpush.setVapidDetails(
    process.env.WELCLY_VAPID_SUBJECT!.trim(),
    process.env.WELCLY_VAPID_PUBLIC_KEY!.trim(),
    process.env.WELCLY_VAPID_PRIVATE_KEY!.trim(),
  );
  const payload = JSON.stringify({
    title: message.title.slice(0, 80),
    body: message.body.slice(0, 180),
    url: message.url,
    tag: message.tag,
  });
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 3600, urgency: "high", timeout: 8000 },
        );
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await removePushSubscription(shopId, s.endpoint).catch(() => {});
        logEvent("push", { ok: false, status: status ?? 0 });
      }
    }),
  );
  return sent;
}
