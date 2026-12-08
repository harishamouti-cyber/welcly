import { createHash } from "node:crypto";
import { hasDatabase } from "./config";

/**
 * Remembers model replies for identical inputs (same question, same page passages, same
 * settings), so a question asked 50 times costs one model call. The key covers the whole
 * prompt, so a changed page, tone or instruction is a different key and never a stale answer.
 *
 * Two layers: this server's memory (instant), then the shared `answer_cache` table, so an answer
 * written on one server instance, or prepared right after a site is read, is reused by all of them.
 */
type Entry = { value: string; until: number };
const MAX_ENTRIES = 2000;
const TTL_MS = 6 * 60 * 60 * 1000;
/** Shared rows live longer: the key already changes whenever a page or setting does. */
const SHARED_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A slow database never slows an answer down: give up and ask the model instead. */
const SHARED_TIMEOUT_MS = 800;

const g = globalThis as typeof globalThis & {
  __welclyAnswerCache?: Map<string, Entry>;
  __welclyAnswerCacheInFlight?: Map<string, Promise<string | null>>;
};
const store = (g.__welclyAnswerCache ||= new Map<string, Entry>());
const inFlightGet = (g.__welclyAnswerCacheInFlight ||= new Map<string, Promise<string | null>>());

export function cacheKey(parts: unknown) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

/** Same question, different typing: case, spacing and punctuation do not change the answer. */
export function normalizeQuestion(question: string) {
  return question
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function cacheGet(key: string) {
  const hit = store.get(key);
  if (!hit) return null;
  if (hit.until < Date.now()) {
    store.delete(key);
    return null;
  }
  // Refresh its place so the most used answers stay.
  store.delete(key);
  store.set(key, hit);
  return hit.value;
}

export function cacheSet(key: string, value: string, ttlMs = TTL_MS) {
  store.set(key, { value, until: Date.now() + Math.min(ttlMs, TTL_MS) });
  while (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
}

export function cacheClear() {
  store.clear();
}

function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T | null> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

async function db() {
  const { adminDb } = await import("./supabase");
  return adminDb();
}

/** Memory first, then the shared table (with in-flight dedupe). Never throws: a miss just means one model call. */
export async function sharedCacheGet(key: string): Promise<string | null> {
  const local = cacheGet(key);
  if (local) return local;
  if (!hasDatabase) return null;
  const pending = inFlightGet.get(key);
  if (pending) return pending;
  const task = (async () => {
    try {
      const client = await db();
      const res = await withTimeout(
        client
          .from("answer_cache")
          .select("value, expires_at")
          .eq("key", key)
          .gt("expires_at", new Date().toISOString())
          .maybeSingle(),
        SHARED_TIMEOUT_MS,
      );
      const row = res?.data as { value?: string; expires_at?: string } | null | undefined;
      if (!row?.value) return null;
      cacheSet(key, row.value, new Date(row.expires_at || 0).getTime() - Date.now());
      return row.value;
    } catch {
      return null;
    }
  })();
  inFlightGet.set(key, task);
  try {
    return await task;
  } finally {
    inFlightGet.delete(key);
  }
}

/** Saves to memory immediately (<0.01ms) and persists to Supabase in the background (never blocks shopper reply). */
export async function sharedCacheSet(
  key: string,
  value: string,
  meta: { shopId: string; question?: string },
) {
  cacheSet(key, value);
  if (!hasDatabase) return;
  void (async () => {
    try {
      const client = await db();
      await withTimeout(
        client.from("answer_cache").upsert({
          key,
          shop_id: meta.shopId,
          question: meta.question?.slice(0, 300) ?? null,
          value,
          expires_at: new Date(Date.now() + SHARED_TTL_MS).toISOString(),
        }),
        SHARED_TIMEOUT_MS * 2,
      );
      // Now and then, sweep rows past their date so the table stays small.
      if (Math.random() < 0.02) {
        void client
          .from("answer_cache")
          .delete()
          .lt("expires_at", new Date().toISOString())
          .then(() => undefined, () => undefined);
      }
    } catch {
      /* memory still has it */
    }
  })();
}
