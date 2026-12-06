/** One JSON line per event. Never pass secrets or raw prompts. */
export function logEvent(
  event: string,
  fields: Record<string, string | number | boolean | null | undefined> = {},
) {
  const payload: Record<string, string | number | boolean | null> = {
    ts: new Date().toISOString(),
    event,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) payload[key] = value;
  }
  console.log(JSON.stringify(payload));
}

const g = globalThis as typeof globalThis & { __welclyAlertTimes?: Map<string, number> };
const alertTimes = (g.__welclyAlertTimes ||= new Map<string, number>());

/**
 * Throttled operational alert (at most once per 10 min per key), sent to every configured place:
 * OPS_ALERT_WEBHOOK_URL (Slack or Discord webhook, or an ntfy.sh topic) and OPS_ALERT_EMAIL (by Resend).
 * Never sends secrets or visitor PII. Always logged, so it is visible in Vercel logs too.
 */
export async function sendOpsAlert(
  key: string,
  summary: string,
  details?: Record<string, string | number | boolean | null | undefined>,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const url = process.env.OPS_ALERT_WEBHOOK_URL?.trim();
  const email = process.env.OPS_ALERT_EMAIL?.trim();
  const canEmail = Boolean(email && process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const canHook = Boolean(url && /^https:\/\//i.test(url));
  logEvent("alert", { key, summary: summary.slice(0, 200) });
  if (!canHook && !canEmail) return false;
  const now = Date.now();
  const last = alertTimes.get(key) || 0;
  if (now - last < 10 * 60 * 1000) return false;
  alertTimes.set(key, now);
  const meta = details
    ? Object.entries(details)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(" ")
    : "";
  const message = meta ? `[Welcly Alert] ${summary} (${meta})` : `[Welcly Alert] ${summary}`;
  const sends: Promise<boolean>[] = [];
  // ntfy (ntfy.sh/<topic>, free, no account, push to a phone) takes plain text; Slack and
  // Discord take JSON.
  const ntfy = canHook && /^https:\/\/(?:[^/]*\.)?ntfy\.sh\//i.test(url!);
  if (canHook)
    sends.push(
      fetchImpl(url!, {
        method: "POST",
        headers: ntfy
          ? { "Content-Type": "text/plain; charset=utf-8", Title: "Welcly alert", Tags: "warning", Priority: "high" }
          : { "Content-Type": "application/json" },
        // Send both `text` (Slack) and `content` (Discord) so either webhook accepts it.
        body: ntfy ? message : JSON.stringify({ text: message, content: message }),
        signal: AbortSignal.timeout(5000),
      }).then((r) => r.ok, () => false),
    );
  if (canEmail)
    sends.push(
      fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [email],
          subject: `[Welcly alert] ${summary.slice(0, 90)}`,
          text: `${message}\n\nTime: ${new Date(now).toISOString()}`,
        }),
        signal: AbortSignal.timeout(5000),
      }).then((r) => r.ok, () => false),
    );
  const results = await Promise.all(sends);
  return results.some(Boolean);
}

export function resetOpsAlertThrottle() {
  alertTimes.clear();
}
