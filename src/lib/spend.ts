import { consumeLimit } from "./store";
import { sendOpsAlert } from "./log";
import type { Shop } from "./types";

/**
 * Spending guard. Model calls cost money; these limits make sure one chatbot (or one abusive
 * visitor) can't run up a bill, and that all chatbots together stay under a daily ceiling. Over
 * a limit the chatbot keeps answering from the page text without the model, so visitors still
 * get grounded answers, and the founder gets an alert.
 *
 * WELCLY_MODEL_OFF=true              turns the model off everywhere (kill switch)
 * WELCLY_DAILY_MODEL_CALLS_DRAFT     model answers a day for a Draft chatbot (default 60)
 * WELCLY_DAILY_MODEL_CALLS_PRO       … Pro (default 400)
 * WELCLY_DAILY_MODEL_CALLS_GROWTH    … Growth (default 1,500)
 * WELCLY_DAILY_MODEL_CALLS_SCALE     … Scale (default 5,000)
 * WELCLY_DAILY_MODEL_CALLS_TOTAL     all chatbots together (default 20,000)
 * WELCLY_DAILY_EMBEDDING_CALLS       search embedding calls, all chatbots together (default 50,000)
 *
 * These count calls, not dollars. For a hard limit in money, also set a credit limit on the
 * OpenRouter key itself (openrouter.ai, Keys, edit key, credit limit).
 */
export function modelKilled() {
  return process.env.WELCLY_MODEL_OFF === "true";
}

const DEFAULTS = { draft: 60, pro: 400, growth: 1500, scale: 5000 } as const;

export function dailyModelCap(shop: Pick<Shop, "plan">) {
  const plan = (shop.plan && shop.plan in DEFAULTS ? shop.plan : "draft") as keyof typeof DEFAULTS;
  const raw = Number(process.env[`WELCLY_DAILY_MODEL_CALLS_${plan.toUpperCase()}`]);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULTS[plan];
}

export function dailyTotalCap() {
  const raw = Number(process.env.WELCLY_DAILY_MODEL_CALLS_TOTAL);
  return Number.isFinite(raw) && raw > 0 ? raw : 20000;
}

const day = () => new Date().toISOString().slice(0, 10);

export function dailyEmbeddingCap() {
  const raw = Number(process.env.WELCLY_DAILY_EMBEDDING_CALLS);
  return Number.isFinite(raw) && raw > 0 ? raw : 50000;
}

/** True when one more embedding call fits today's ceiling for all chatbots. Counts the call. */
export async function allowEmbeddingCall() {
  if (modelKilled()) return false;
  try {
    if (await consumeLimit("embed-day:all", dailyEmbeddingCap(), 86400)) return true;
    void sendOpsAlert(`cap-embed:${day()}`, `All chatbots reached the daily search-embedding limit (${dailyEmbeddingCap()} calls). Search uses keywords only until tomorrow.`);
    return false;
  } catch {
    return false;
  }
}

/** True when this chatbot may make one more model call today. Counts the call. */
export async function allowModelCall(shop: Pick<Shop, "id" | "plan"> & { slug?: string }) {
  if (modelKilled()) return false;
  try {
    // The shop's own limit first, so a shop over its limit never counts toward the total.
    if (!(await consumeLimit(`model-day:${shop.id}`, dailyModelCap(shop), 86400))) {
      void sendOpsAlert(`cap:${shop.id}:${day()}`, `${shop.slug || shop.id} reached its daily AI limit (${dailyModelCap(shop)} answers, plan ${shop.plan || "draft"}). It keeps answering from page text.`);
      return false;
    }
    // Then all chatbots together: the ceiling on the whole bill.
    if (!(await consumeLimit(`model-day:all`, dailyTotalCap(), 86400))) {
      void sendOpsAlert(`cap-total:${day()}`, `All chatbots reached the daily AI limit (${dailyTotalCap()} answers). Answers now come from page text only until tomorrow.`);
      return false;
    }
    return true;
  } catch {
    // If the counter can't be reached, fail closed: answer from page text without the model.
    return false;
  }
}
