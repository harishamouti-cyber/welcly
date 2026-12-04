/**
 * Short alerts to the owner's Slack or Discord channel (an incoming-webhook link they paste).
 * Only Slack and Discord webhook hosts are accepted, so the link can't point anywhere else.
 */
import { logEvent } from "./log";

export function alertTarget(url: string | null | undefined): "slack" | "discord" | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    if (u.hostname === "hooks.slack.com" && u.pathname.startsWith("/services/")) return "slack";
    if (/^(discord|discordapp)\.com$/.test(u.hostname) && u.pathname.startsWith("/api/webhooks/")) return "discord";
  } catch {}
  return null;
}

const clip = (v: unknown, n = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** One readable line per event, or null for events the owner doesn't need pinged about. */
export function alertText(shopName: string, event: string, data: Record<string, unknown>) {
  switch (event) {
    case "lead.created":
      return `New ${data.kind === "handoff" ? "request for a person" : data.kind === "visit" ? "visit request" : "lead"} on ${shopName}: ${clip(data.email, 254)}`;
    case "booking.created":
      return `New booking on ${shopName}: ${clip(data.name || data.email)}${data.note ? ` (${clip(data.note, 120)})` : ""}`;
    case "answer.missed":
      return data.question ? `${shopName} couldn't answer: “${clip(data.question)}”. Teach it in your inbox.` : null;
    default:
      return null;
  }
}

export async function sendChatAlert(url: string | null | undefined, text: string | null, fetcher: typeof fetch = fetch) {
  const target = alertTarget(url);
  if (!target || !text) return;
  const payload = target === "slack" ? { text } : { content: text, allowed_mentions: { parse: [] } };
  try {
    const res = await fetcher(url!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    logEvent("chat_alert", { target, ok: res.ok, status: res.status });
  } catch {
    logEvent("chat_alert", { target, ok: false, status: 0 });
  }
}
