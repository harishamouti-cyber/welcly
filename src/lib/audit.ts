/**
 * Activity log: who changed what in a chatbot, for owners and their team. Records the person,
 * the action and which settings changed, never secret values (tokens, keys, passwords). Writing
 * the log never blocks or breaks the action itself.
 */
import { randomUUID } from "node:crypto";
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";
import type { Shop } from "./types";

export type AuditEntry = {
  id: string;
  shop_id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};

/** Plain names for each action, shown on the Activity page. */
export const AUDIT_LABELS: Record<string, string> = {
  "settings.updated": "Changed settings",
  "knowledge.added": "Added an answer or document",
  "knowledge.deleted": "Deleted an answer or document",
  "page.removed": "Removed a page",
  "site.reread": "Re-read the website",
  "member.invited": "Invited a team member",
  "member.removed": "Removed a team member",
  "channel.connected": "Connected a chat app",
  "channel.disconnected": "Disconnected a chat app",
  "orders.connected": "Connected order lookup",
  "orders.disconnected": "Disconnected order lookup",
  "privacy.exported": "Exported all data",
  "privacy.erased": "Deleted a visitor’s data",
  "apikey.created": "Created an API key",
  "apikey.revoked": "Revoked the API key",
  "chatbot.deleted": "Deleted the chatbot",
  "reply.sent": "Replied to a visitor",
  "security.2fa_on": "Turned on two-step login",
  "security.2fa_off": "Turned off two-step login",
};

const SECRET = /token|secret|key|password|hash|enc$/i;

/** Drops secret values and keeps details small. */
export function safeDetails(details: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(details)) {
    if (SECRET.test(k)) continue;
    if (Array.isArray(v)) out[k] = v.slice(0, 30).map((x) => (typeof x === "string" ? x.slice(0, 80) : x));
    else if (typeof v === "string") out[k] = v.slice(0, 200);
    else if (typeof v === "number" || typeof v === "boolean" || v === null) out[k] = v;
  }
  return out;
}

async function actor() {
  try {
    const { authClient } = await import("./supabase");
    const client = await authClient();
    const user = client ? (await client.auth.getUser()).data.user : null;
    return user ? { id: user.id, email: user.email || null } : null;
  } catch {
    return null;
  }
}

// Local development keeps the log in memory.
const g = globalThis as typeof globalThis & { __welclyAudit?: AuditEntry[] };
const memory = (g.__welclyAudit ||= []);

export async function recordAudit(
  shop: Pick<Shop, "id">,
  action: keyof typeof AUDIT_LABELS | string,
  details?: Record<string, unknown>,
  who?: { id: string | null; email: string | null } | null,
) {
  try {
    const person = who === undefined ? await actor() : who;
    const row: AuditEntry = {
      id: randomUUID(),
      shop_id: shop.id,
      actor_id: person?.id ?? null,
      // No signed-in person: the draft's creator, using the claim cookie.
      actor_email: person?.email ?? (person ? null : "draft owner"),
      action,
      details: safeDetails(details),
      created_at: new Date().toISOString(),
    };
    if (hasDatabase) {
      const { error } = await adminDb().from("audit_log").insert(row);
      if (error) console.error("Welcly audit log write failed:", error.message);
      return;
    }
    memory.unshift(row);
    if (memory.length > 2000) memory.length = 2000;
  } catch (error) {
    console.error("Welcly audit log write failed:", error instanceof Error ? error.message : error);
  }
}

export async function listAudit(shopId: string, limit = 200): Promise<AuditEntry[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("audit_log")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error("Could not read the activity log.");
    return (data as AuditEntry[]) || [];
  }
  return memory.filter((r) => r.shop_id === shopId).slice(0, limit);
}
