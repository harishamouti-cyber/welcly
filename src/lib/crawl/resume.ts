/**
 * Background reading continues by each batch calling the next one. When one of those calls is
 * cut off (a timeout, a deploy), the chain stops and the chatbot says "still reading" forever.
 * This restarts it: whenever a chatbot whose reading has made no progress for a few minutes is
 * used (a shopper chats, the owner opens Studio), the next batch is started again.
 */
import { after } from "next/server";
import { appUrl } from "@/lib/config";
import { markSetup } from "@/lib/setup";
import type { Shop } from "@/lib/types";

export const STALL_MS = 3 * 60_000;

/** True when reading is unfinished and nothing has happened for STALL_MS. */
export function crawlStalled(shop: Pick<Shop, "crawl_status" | "crawl_token" | "setup" | "created_at" | "last_synced_at">, now = Date.now()) {
  if (shop.crawl_status !== "running" || !shop.crawl_token) return false;
  const last = Date.parse(shop.setup?.crawl_tick_at || shop.last_synced_at || shop.created_at) || 0;
  return now - last > STALL_MS;
}

/** Restart stalled reading after the response is sent. Never throws, never slows the caller. */
export function resumeStalledCrawl(shop: Shop) {
  if (!crawlStalled(shop)) return;
  try {
    after(async () => {
      try {
        // Claim the restart first, so many shoppers at once start one batch, not many.
        await markSetup(shop, { crawl_tick_at: new Date().toISOString() });
        await fetch(`${appUrl}/api/shops/${shop.slug}/crawl`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: appUrl },
          body: JSON.stringify({ token: shop.crawl_token }),
          signal: AbortSignal.timeout(55_000),
        });
      } catch (error) {
        console.error("Welcly crawl resume failed:", error instanceof Error ? error.message : error);
      }
    });
  } catch {
    /* outside a request (tests, scripts): nothing to resume */
  }
}
