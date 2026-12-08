import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { hasDatabase } from "./config";
import { adminDb } from "./supabase";

export type MetricTotals = {
  count: number;
  amount_cents: number;
};

type LocalMetricsStore = Record<
  string, // shopId
  Record<
    string, // YYYY-MM-DD (UTC)
    Record<string, MetricTotals> // metric -> totals
  >
>;

const METRICS_FILE = path.join(process.cwd(), ".data", "welcly-metrics.json");
let localCache: LocalMetricsStore | null = null;
let loadPromise: Promise<LocalMetricsStore> | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushChain: Promise<void> = Promise.resolve();
let rpcMissingWarned = false;

function utcDay(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

async function ensureLocalStore(): Promise<LocalMetricsStore> {
  if (localCache) return localCache;
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const raw = await readFile(METRICS_FILE, "utf8");
        const parsed = JSON.parse(raw) as LocalMetricsStore;
        localCache = parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        localCache = {};
      }
      return localCache;
    })();
  }
  return loadPromise;
}

function scheduleLocalFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (!localCache) return;
    const snapshot = JSON.stringify(localCache);
    flushChain = flushChain
      .then(async () => {
        await mkdir(path.dirname(METRICS_FILE), { recursive: true });
        const tmp = `${METRICS_FILE}.${process.pid}.tmp`;
        await writeFile(tmp, snapshot, "utf8");
        await rename(tmp, METRICS_FILE);
      })
      .catch(() => undefined);
  }, 50);
  // Never keep short-lived scripts or test processes alive waiting for a flush.
  flushTimer.unref?.();
}

/**
 * Atomically increments a per-shop daily counter (no read-modify-write race on shop.setup).
 * - Production (Supabase): single SQL UPSERT via public.increment_shop_metric RPC.
 * - Local mode: synchronous in-memory Map update + coalesced atomic disk flush (<0.01ms hot path).
 */
export async function incrementShopMetric(
  shopId: string,
  metric: string,
  opts?: { delta?: number; cents?: number; nowMs?: number },
): Promise<MetricTotals> {
  const delta = Math.max(0, Math.floor(opts?.delta ?? 1));
  const cents = Math.max(0, Math.floor(opts?.cents ?? 0));
  if (!shopId || !metric) return { count: 0, amount_cents: 0 };

  if (hasDatabase) {
    try {
      const { data, error } = await adminDb().rpc("increment_shop_metric", {
        target_shop: shopId,
        metric_name: metric,
        delta,
        delta_cents: cents,
      });
      if (!error) {
        const row = Array.isArray(data) ? data[0] : data;
        return {
          count: Number(row?.count ?? delta),
          amount_cents: Number(row?.amount_cents ?? cents),
        };
      }
      if (!rpcMissingWarned) {
        rpcMissingWarned = true;
        console.warn("Welcly increment_shop_metric RPC unavailable, using memory fallback:", error.message);
      }
    } catch (err) {
      if (!rpcMissingWarned) {
        rpcMissingWarned = true;
        console.warn("Welcly increment_shop_metric failed, using memory fallback:", err);
      }
    }
  }

  const store = await ensureLocalStore();
  const day = utcDay(opts?.nowMs);
  const byDay = (store[shopId] ||= {});
  const byMetric = (byDay[day] ||= {});
  const cur = (byMetric[metric] ||= { count: 0, amount_cents: 0 });
  cur.count += delta;
  cur.amount_cents += cents;
  scheduleLocalFlush();
  return { count: cur.count, amount_cents: cur.amount_cents };
}

/** Reads aggregated atomic metric totals for a shop (all time, or the last `days` UTC days). */
export async function getShopMetrics(
  shopId: string,
  opts?: { days?: number; nowMs?: number },
): Promise<Record<string, MetricTotals>> {
  const totals: Record<string, MetricTotals> = {};
  if (!shopId) return totals;

  const cutoffDay =
    opts?.days && opts.days > 0
      ? utcDay((opts.nowMs ?? Date.now()) - (opts.days - 1) * 86_400_000)
      : null;

  if (hasDatabase) {
    try {
      let query = adminDb()
        .from("shop_daily_metrics")
        .select("metric,count,amount_cents,day")
        .eq("shop_id", shopId);
      if (cutoffDay) query = query.gte("day", cutoffDay);
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const m = String(row.metric || "");
          if (!m) continue;
          const acc = (totals[m] ||= { count: 0, amount_cents: 0 });
          acc.count += Number(row.count || 0);
          acc.amount_cents += Number(row.amount_cents || 0);
        }
        return totals;
      }
    } catch {
      /* fall back to local cache if table not migrated yet */
    }
  }

  const store = await ensureLocalStore();
  const byDay = store[shopId] || {};
  for (const [day, metrics] of Object.entries(byDay)) {
    if (cutoffDay && day < cutoffDay) continue;
    for (const [m, v] of Object.entries(metrics)) {
      const acc = (totals[m] ||= { count: 0, amount_cents: 0 });
      acc.count += v.count;
      acc.amount_cents += v.amount_cents;
    }
  }
  return totals;
}

/** Clears local in-memory metrics (for deterministic tests). */
export function resetLocalMetricsForTest(shopId?: string) {
  if (!localCache) localCache = {};
  if (shopId) delete localCache[shopId];
  else localCache = {};
}
