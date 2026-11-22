import { createHash } from "node:crypto";

/**
 * Remembers model replies for identical inputs (same question, same page passages, same
 * settings), so a question asked 50 times costs one model call. The key covers the whole
 * prompt, so a changed page, tone or instruction is a different key and never a stale answer.
 * Per server instance, bounded, and short-lived.
 */
type Entry = { value: string; until: number };
const MAX_ENTRIES = 2000;
const TTL_MS = 6 * 60 * 60 * 1000;

const g = globalThis as typeof globalThis & { __welclyAnswerCache?: Map<string, Entry> };
const store = (g.__welclyAnswerCache ||= new Map<string, Entry>());

export function cacheKey(parts: unknown) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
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

export function cacheSet(key: string, value: string) {
  store.set(key, { value, until: Date.now() + TTL_MS });
  while (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
}

export function cacheClear() {
  store.clear();
}
