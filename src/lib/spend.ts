import { consumeLimit } from "./store";
import type { Shop } from "./types";

/**
 * Spending guard. Model calls cost money; these limits make sure one chatbot (or one abusive
 * visitor) can't run up a bill. Over a limit the chatbot keeps answering from the page text
 * without the model, so visitors still get grounded answers.
 *
 * WELCLY_MODEL_OFF=true            turns the model off everywhere (kill switch)
 * WELCLY_DAILY_MODEL_CALLS_DRAFT   model answers a day for a draft chatbot (default 60)
 * WELCLY_DAILY_MODEL_CALLS_PRO     model answers a day for a Pro chatbot (default 400)
 */
export function modelKilled() {
  return process.env.WELCLY_MODEL_OFF === "true";
}

export function dailyModelCap(shop: Pick<Shop, "plan">) {
  const pro = shop.plan === "pro";
  const raw = Number(
    pro ? process.env.WELCLY_DAILY_MODEL_CALLS_PRO : process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT,
  );
  return Number.isFinite(raw) && raw > 0 ? raw : pro ? 400 : 60;
}

/** True when this chatbot may make one more model call today. Counts the call. */
export async function allowModelCall(shop: Shop) {
  if (modelKilled()) return false;
  try {
    return await consumeLimit(`model-day:${shop.id}`, dailyModelCap(shop), 86400);
  } catch {
    // If the counter can't be reached, fail closed: answer from page text without the model.
    return false;
  }
}
