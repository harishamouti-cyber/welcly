import type { Shop, ShopPlan } from "./types";

/**
 * Plan limits for the chatbot builder.
 *
 * Limits belong to the account (the shop owner), not to one chatbot:
 * - Draft: 1 chatbot, 200 messages a month shared across the account.
 * - Pro: 3 chatbots, 1,000 messages a month shared across the account.
 *
 * Unclaimed drafts (no owner yet) count as their own Draft account.
 */
export const PLAN_LIMITS: Record<ShopPlan, { chatbots: number; messages: number; label: string }> = {
  draft: { chatbots: 1, messages: 200, label: "Draft" },
  pro: { chatbots: 3, messages: 1000, label: "Pro" },
};

type PlanFields = Pick<Shop, "plan" | "plan_status">;

/** A Pro plan only counts while billing says it is active (or has no status yet). */
export function effectivePlan(plan?: string | null, status?: string | null): ShopPlan {
  return plan === "pro" && (status == null || status === "active") ? "pro" : "draft";
}

/** The best active plan across every chatbot an owner has. */
export function accountPlan(chatbots: PlanFields[]): ShopPlan {
  return chatbots.some((c) => effectivePlan(c.plan, c.plan_status) === "pro")
    ? "pro"
    : "draft";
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
  return plan === "pro"
    ? `Your Pro plan includes ${limit} chatbots. Delete one to make room for a new one.`
    : `Your Draft plan includes ${limit} chatbot. Upgrade to Pro for up to ${PLAN_LIMITS.pro.chatbots}.`;
}
