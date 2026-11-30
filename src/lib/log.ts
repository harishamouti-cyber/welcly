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
 * Throttled operational alert (at most once per 10 min per key) sent to
 * OPS_ALERT_WEBHOOK_URL (compatible with both Slack & Discord webhooks).
 * Never sends secrets or visitor PII.
 */
export async function sendOpsAlert(
  key: string,
  summary: string,
  details?: Record<string, string | number | boolean | null | undefined>,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const url = process.env.OPS_ALERT_WEBHOOK_URL?.trim();
  if (!url || !/^https:\/\//i.test(url)) return false;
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
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Send both `text` (Slack) and `content` (Discord) so either webhook accepts it.
      body: JSON.stringify({ text: message, content: message }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function resetOpsAlertThrottle() {
  alertTimes.clear();
}
