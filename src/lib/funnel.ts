/**
 * The founder's funnel: how many people try a site, get a chatbot, see it answer, claim it,
 * put it on their site and pay. Paste attempts are recorded here (host only, never the person)
 * so failed tries, which make no shop, still count. Recording never slows or breaks the paste.
 */
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";

export type Funnel = {
  tried: number;
  tried_failed: number;
  made: number;
  chatted: number;
  claimed: number;
  installed: number;
  paying: number;
  fail_reasons: { reason: string; n: number }[];
  recent_failures: { host: string; reason: string | null; at: string }[];
  median_ms: number | null;
};

/** Plain-language step names, in order, with what each one counts. */
export const FUNNEL_STEPS: ReadonlyArray<readonly [key: keyof Funnel, label: string, hint: string]> = [
  ["tried", "Pasted a site", "Every try on the homepage, including ones that failed."],
  ["made", "Got a chatbot", "The site was read and a chatbot was made."],
  ["chatted", "Saw it answer", "At least one question was asked, by the owner or a visitor."],
  ["claimed", "Claimed it", "Signed in with their email, so it's theirs."],
  ["installed", "Put it on their site", "The chat bubble loaded on their own website."],
  ["paying", "Paying", "On a paid plan, active or in trial."],
];

/** Only the host, cut to fit: "https://Shop.com/a?b" -> "shop.com". */
export function attemptHost(input: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
    return url.hostname.replace(/^www\./, "").toLowerCase().slice(0, 255);
  } catch {
    return input.trim().toLowerCase().slice(0, 60) || "unknown";
  }
}

export async function recordAttempt(input: string, ok: boolean, reason: string | null, ms: number) {
  if (!hasDatabase) return;
  try {
    const { error } = await adminDb()
      .from("site_attempts")
      .insert({ host: attemptHost(input), ok, reason: reason ? reason.slice(0, 300) : null, ms: Math.round(ms) });
    if (error) console.error("Welcly funnel write failed:", error.message);
  } catch (error) {
    console.error("Welcly funnel write failed:", error instanceof Error ? error.message : error);
  }
}

/** Funnel for shops made in the last `days` days (0 = all time). Null when it can't be read. */
export async function funnelNumbers(days: number): Promise<Funnel | null> {
  if (!hasDatabase) return null;
  const since = days ? new Date(Date.now() - days * 86400000).toISOString() : "2000-01-01T00:00:00Z";
  const { data, error } = await adminDb().rpc("ops_funnel", { since });
  if (error) {
    console.error("Welcly funnel read failed:", error.message);
    return null;
  }
  return data as Funnel;
}

/** "Got a chatbot" as a share of the step before, rounded: 12 of 40 -> "30%". */
export function stepRate(n: number, previous: number | null) {
  if (previous == null || previous <= 0) return "";
  return `${Math.round((100 * n) / previous)}%`;
}

/** Who may open /ops: signed-in emails listed in OPS_EMAILS (comma-separated). */
export function isOpsEmail(email: string | null | undefined) {
  const allowed = (process.env.OPS_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email && allowed.includes(email.toLowerCase()));
}
