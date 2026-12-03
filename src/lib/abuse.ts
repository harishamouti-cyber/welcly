/**
 * Abuse limits for the chat. A shop's monthly messages are its money, so one person (or a
 * script) must not be able to use them up.
 *
 *   per visitor, per shop: 8 a minute, 60 an hour, 150 a day
 *   per shop, all visitors together: 120 a minute (a flood from many addresses)
 *
 * And two kinds of message are answered without the model and without using the allowance:
 * the same message sent again and again, and messages with no words in them.
 */
import { consumeLimit } from "./store";
import { sendOpsAlert } from "./log";

export const VISITOR_LIMITS = [
  { count: 8, seconds: 60, name: "minute" },
  { count: 60, seconds: 3600, name: "hour" },
  { count: 150, seconds: 86400, name: "day" },
] as const;
export const SHOP_BURST = { count: 120, seconds: 60 };

/** No letters or digits in any script: emoji, punctuation, keyboard mash of symbols. */
export function hasNoWords(message: string) {
  return !/[\p{L}\p{N}]/u.test(message);
}

/** Capitals, punctuation and spacing don't make a message different. */
const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** This message is the third identical one in a row from this visitor. */
export function isRepeat(message: string, earlierUserMessages: string[]) {
  const last = earlierUserMessages.slice(-2).map(norm);
  return last.length === 2 && last.every((m) => m === norm(message));
}

/**
 * True when the whole shop is getting more messages a minute than people type. Raises one
 * alert for the founder (throttled), so a flood is seen while it happens.
 */
export async function shopFlooded(shop: { id: string; slug: string }) {
  const ok = await consumeLimit(`shop-burst:${shop.id}`, SHOP_BURST.count, SHOP_BURST.seconds).catch(() => true);
  if (!ok)
    void sendOpsAlert(`flood:${shop.id}`, `Chat flood on ${shop.slug}: over ${SHOP_BURST.count} messages a minute; extra messages are refused.`, {
      shop: shop.slug,
    });
  return !ok;
}
