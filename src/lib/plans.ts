import type { Shop, ShopPlan } from "./types";

/**
 * Plan limits for the chatbot builder.
 *
 * Limits belong to the account (the shop owner), not to one chatbot:
 * - Draft:  1 chatbot,    200 messages/month ($0)
 * - Pro:    3 chatbots, 1,000 messages/month ($24/mo)
 * - Growth: 10 chatbots, 5,000 messages/month ($79/mo)
 * - Scale:  25 chatbots, 20,000 messages/month ($199/mo)
 *
 * Unclaimed drafts (no owner yet) count as their own Draft account.
 */
export const PLAN_LIMITS: Record<
  ShopPlan,
  { chatbots: number; messages: number; label: string; priceUsd: number }
> = {
  draft: { chatbots: 1, messages: 200, label: "Draft", priceUsd: 0 },
  pro: { chatbots: 3, messages: 1000, label: "Pro", priceUsd: 24 },
  growth: { chatbots: 10, messages: 5000, label: "Growth", priceUsd: 79 },
  scale: { chatbots: 25, messages: 20000, label: "Scale", priceUsd: 199 },
};

const PLAN_RANK: Record<ShopPlan, number> = {
  draft: 0,
  pro: 1,
  growth: 2,
  scale: 3,
};

type PlanFields = Pick<Shop, "plan" | "plan_status">;

export function isPaidPlan(plan?: string | null): plan is Exclude<ShopPlan, "draft"> {
  return plan === "pro" || plan === "growth" || plan === "scale";
}

/** A paid plan only counts while billing says it is active (or has no status yet). */
export function effectivePlan(plan?: string | null, status?: string | null): ShopPlan {
  if (isPaidPlan(plan) && (status == null || status === "active")) return plan;
  return "draft";
}

/** The highest active plan across every chatbot an owner has. */
export function accountPlan(chatbots: PlanFields[]): ShopPlan {
  let best: ShopPlan = "draft";
  for (const bot of chatbots) {
    const p = effectivePlan(bot.plan, bot.plan_status);
    if (PLAN_RANK[p] > PLAN_RANK[best]) best = p;
  }
  return best;
}

export function chatbotLimit(plan: ShopPlan) {
  return PLAN_LIMITS[plan].chatbots;
}

export function messageLimit(plan: ShopPlan) {
  return PLAN_LIMITS[plan].messages;
}

export function canCreateChatbot(existing: PlanFields[]) {
  const plan = accountPlan(existing);
  const limit = chatbotLimit(plan);
  return { ok: existing.length < limit, plan, limit, used: existing.length };
}

export function chatbotLimitMessage(plan: ShopPlan) {
  const limit = chatbotLimit(plan);
  if (plan === "scale") {
    return `Your Scale plan includes ${limit} chatbots. Delete one to make room for a new one.`;
  }
  if (plan === "growth") {
    return `Your Growth plan includes ${limit} chatbots. Upgrade to Scale for up to ${PLAN_LIMITS.scale.chatbots}, or delete one.`;
  }
  if (plan === "pro") {
    return `Your Pro plan includes ${limit} chatbots. Delete one to make room for a new one.`;
  }
  return `Your Draft plan includes ${limit} chatbot. Upgrade to Pro for up to ${PLAN_LIMITS.pro.chatbots}.`;
}
