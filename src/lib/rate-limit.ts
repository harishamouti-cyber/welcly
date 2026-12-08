import { createHash } from "node:crypto";
import { hasDatabase } from "./config";
import { adminDb } from "./supabase";

export type RateLimitFetch = (
  input: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

type UpstashConfig = {
  url: string;
  token: string;
};

function upstashConfig(): UpstashConfig | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!url || !token) return null;
  return { url, token };
}

/** Local short-circuit for already-exhausted buckets: rejects abuse bursts in <0.01ms without hitting Redis/DB. */
const DENIED_UNTIL = new Map<string, number>();
/** O(1) local fixed-window buckets used when neither Upstash nor Supabase is configured. */
const LOCAL_BUCKETS = new Map<string, { count: number; until: number }>();

function rememberDenied(key: string, untilMs: number) {
  DENIED_UNTIL.set(key, untilMs);
  if (DENIED_UNTIL.size > 2000) {
    const oldest = DENIED_UNTIL.keys().next().value;
    if (oldest) DENIED_UNTIL.delete(oldest);
  }
}

function consumeLocalBucket(
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number,
): boolean {
  const windowMs = Math.max(1, windowSeconds) * 1000;
  if (LOCAL_BUCKETS.size > 4000) {
    for (const [k, v] of LOCAL_BUCKETS) {
      if (v.until <= nowMs) LOCAL_BUCKETS.delete(k);
    }
  }
  const existing = LOCAL_BUCKETS.get(key);
  if (!existing || existing.until <= nowMs) {
    const until = nowMs + windowMs;
    LOCAL_BUCKETS.set(key, { count: 1, until });
    if (1 > limit) rememberDenied(key, until);
    return 1 <= limit;
  }
  existing.count += 1;
  if (existing.count > limit) {
    rememberDenied(key, existing.until);
    return false;
  }
  return true;
}

async function consumeUpstashLimit(
  cfg: UpstashConfig,
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number,
  fetcher: RateLimitFetch,
): Promise<{ allowed: boolean; resetAt: number } | null> {
  const windowMs = Math.max(1, windowSeconds) * 1000;
  const slot = Math.floor(nowMs / windowMs);
  const resetAt = (slot + 1) * windowMs;
  const redisKey = `welcly:rl:${key}:${slot}`;
  try {
    const res = await fetcher(`${cfg.url}/pipeline`, {
      method: "POST",
      signal: AbortSignal.timeout(1200),
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, Math.max(1, Math.ceil(windowSeconds)), "NX"],
      ]),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    const count = Number(rows?.[0]?.result);
    if (!Number.isFinite(count) || count <= 0) return null;
    return { allowed: count <= limit, resetAt };
  } catch {
    return null;
  }
}

/**
 * Distributed rate limiter backed by:
 *   1. L0 local denied short-circuit (<0.01ms for repeat bursts already over limit)
 *   2. Upstash Redis REST atomic pipeline (INCR + EXPIRE NX) when UPSTASH_REDIS_REST_* env vars are set
 *   3. Supabase Postgres consume_rate_limit RPC when database is configured
 *   4. O(1) in-memory Map in local dev/test mode (never rewrites .data/welcly.json)
 */
export async function consumeDistributedLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  opts?: {
    nowMs?: number;
    fetcher?: RateLimitFetch;
    upstash?: UpstashConfig | null;
  },
): Promise<boolean> {
  const nowMs = opts?.nowMs ?? Date.now();
  const deniedUntil = DENIED_UNTIL.get(key);
  if (deniedUntil !== undefined) {
    if (deniedUntil > nowMs) return false;
    DENIED_UNTIL.delete(key);
  }

  const cfg = opts?.upstash !== undefined ? opts.upstash : upstashConfig();
  if (cfg) {
    const res = await consumeUpstashLimit(
      cfg,
      key,
      limit,
      windowSeconds,
      nowMs,
      opts?.fetcher || (fetch as unknown as RateLimitFetch),
    );
    if (res !== null) {
      if (!res.allowed) rememberDenied(key, res.resetAt);
      return res.allowed;
    }
  }

  if (hasDatabase && !opts?.upstash) {
    const { data, error } = await adminDb().rpc("consume_rate_limit", {
      bucket_key: key,
      max_hits: limit,
      window_seconds: windowSeconds,
    });
    if (error) throw new Error(error.message);
    const allowed = Boolean(data);
    if (!allowed) {
      rememberDenied(key, nowMs + Math.min(windowSeconds * 1000, 15_000));
    }
    return allowed;
  }

  return consumeLocalBucket(key, limit, windowSeconds, nowMs);
}

/**
 * Two-tier cache for hot read-only lookups (e.g. MCP shop + pages):
 *   - L1: in-process TTL cache + in-flight promise deduplication (<0.01ms)
 *   - L2: Upstash Redis REST GET/SET EX when configured (shared across serverless instances)
 */
const L1_CACHE = new Map<string, { expiresAt: number; value: unknown }>();
const L1_INFLIGHT = new Map<string, Promise<unknown>>();
const PRIVATE_KEYS = /^(chat-shop|shop|pqa-shop):/;

export async function sharedCache<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
  opts?: { fetcher?: RateLimitFetch; upstash?: UpstashConfig | null },
): Promise<T> {
  const now = Date.now();
  const ttlMs = Math.max(1, ttlSeconds) * 1000;
  const hit = L1_CACHE.get(key);
  if (hit && hit.expiresAt > now) return hit.value as T;

  const inflight = L1_INFLIGHT.get(key);
  if (inflight) return inflight as Promise<T>;

  // Whole shop rows carry secrets (webhook secret, crawl token): they stay in this server's
  // memory and are never copied to Redis.
  const cfg = PRIVATE_KEYS.test(key) ? null : opts?.upstash !== undefined ? opts.upstash : upstashConfig();
  const fetcher = opts?.fetcher || (fetch as unknown as RateLimitFetch);
  const redisKey = `welcly:cache:${key}`;

  const task = (async (): Promise<T> => {
    if (cfg) {
      try {
        const res = await fetcher(`${cfg.url}/get/${encodeURIComponent(redisKey)}`, {
          method: "GET",
          signal: AbortSignal.timeout(800),
          headers: { Authorization: `Bearer ${cfg.token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { result?: string | null };
          if (typeof data?.result === "string" && data.result.length) {
            const parsed = JSON.parse(data.result) as T;
            L1_CACHE.set(key, { expiresAt: Date.now() + ttlMs, value: parsed });
            if (L1_CACHE.size > 500) {
              const oldest = L1_CACHE.keys().next().value;
              if (oldest) L1_CACHE.delete(oldest);
            }
            return parsed;
          }
        }
      } catch {
        /* fall through to primary loader */
      }
    }

    const value = await load();
    if (value !== null && value !== undefined) {
      L1_CACHE.set(key, { expiresAt: Date.now() + ttlMs, value });
      if (L1_CACHE.size > 500) {
        const oldest = L1_CACHE.keys().next().value;
        if (oldest) L1_CACHE.delete(oldest);
      }
      if (cfg) {
        // Fire-and-forget L2 write so callers never wait on Redis serialization.
        const serialized = JSON.stringify(value);
        if (serialized.length <= 262_144) {
          void fetcher(`${cfg.url}/pipeline`, {
            method: "POST",
            signal: AbortSignal.timeout(1000),
            headers: {
              Authorization: `Bearer ${cfg.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify([["SET", redisKey, serialized, "EX", Math.ceil(ttlSeconds)]]),
          }).catch(() => undefined);
        }
      }
    }
    return value;
  })();

  L1_INFLIGHT.set(key, task);
  try {
    return await task;
  } finally {
    L1_INFLIGHT.delete(key);
  }
}

/** Computes a fast weak ETag for JSON/JS HTTP responses (enables 0-byte 304 Not Modified). */
export function weakEtag(body: string): string {
  return `W/"${createHash("sha256").update(body).digest("base64url").slice(0, 16)}"`;
}

/**
 * Evicts sharedCache entries whose key starts with `prefix` (e.g. after an owner edits Q&A or
 * settings). In this server's memory by prefix; in Redis the exact key too, so the next request
 * doesn't load the old copy back from there.
 */
export function invalidateSharedCache(prefix: string, opts?: { fetcher?: RateLimitFetch; upstash?: UpstashConfig | null }) {
  for (const key of L1_CACHE.keys()) {
    if (key.startsWith(prefix)) L1_CACHE.delete(key);
  }
  const cfg = opts?.upstash !== undefined ? opts.upstash : upstashConfig();
  // Only exact per-shop keys ("embed:<slug>") are deleted in Redis; a bare prefix would need a scan.
  if (cfg && /:[^:]+$/.test(prefix) && !PRIVATE_KEYS.test(prefix)) {
    const fetcher = opts?.fetcher || (fetch as unknown as RateLimitFetch);
    void fetcher(`${cfg.url}/pipeline`, {
      method: "POST",
      signal: AbortSignal.timeout(1000),
      headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["DEL", `welcly:cache:${prefix}`]]),
    }).catch(() => undefined);
  }
}

/** Evicts all per-shop L1 caches (chat, embed, feed, llms, MCP, product-qa) on any shop write. */
export function invalidateShopCaches(slug?: string) {
  const prefixes = ["chat-shop:", "embed:", "feed:", "llms:", "pqa-shop:", "shop:"];
  for (const p of prefixes) {
    invalidateSharedCache(slug ? `${p}${slug}` : p);
  }
}

/** Clears local rate-limit and cache maps (for deterministic unit tests). */
export function resetRateLimitStateForTest() {
  DENIED_UNTIL.clear();
  LOCAL_BUCKETS.clear();
  L1_CACHE.clear();
  L1_INFLIGHT.clear();
}
