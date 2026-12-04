import { createHmac } from "node:crypto";
import { normalizeSite } from "./crawler";
import { logEvent } from "./log";
import type { Shop } from "./types";
import { alertText, sendChatAlert } from "./chat-alerts";

export function signWebhook(secret: string, body: string) {
  return createHmac("sha256", secret).update(body).digest("hex");
}

/** One-shot POST. A down endpoint does not fail the visitor's request. */
export async function dispatchShopEvent(
  shop: Pick<Shop, "id" | "slug" | "webhook_url" | "webhook_secret"> & Partial<Pick<Shop, "name" | "setup">>,
  event: string,
  data: Record<string, string | number | boolean | null>,
) {
  // The Slack/Discord alert and the owner's own webhook go out side by side.
  await Promise.all([
    shop.setup?.alert_url
      ? sendChatAlert(shop.setup.alert_url, alertText(shop.name || shop.slug, event, data))
      : null,
    postWebhook(shop, event, data),
  ]);
}

async function postWebhook(
  shop: Pick<Shop, "id" | "slug" | "webhook_url" | "webhook_secret">,
  event: string,
  data: Record<string, string | number | boolean | null>,
) {
  const url = shop.webhook_url;
  if (!url) return;
  try {
    normalizeSite(url);
  } catch {
    logEvent("webhook", { event, ok: false, status: 0 });
    return;
  }
  const body = JSON.stringify({
    event,
    shop_id: shop.id,
    shop_slug: shop.slug,
    created_at: new Date().toISOString(),
    data,
  });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "Welcly-Webhooks",
  };
  if (shop.webhook_secret)
    headers["X-Welcly-Signature"] = signWebhook(shop.webhook_secret, body);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(4000),
    });
    logEvent("webhook", { event, ok: response.ok, status: response.status });
  } catch {
    logEvent("webhook", { event, ok: false, status: 0 });
  }
}
