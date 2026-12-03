/** Minutes the owner counts as "in the chat" after their last reply. */
export const OWNER_LIVE_MINUTES = 15;

/** True while the owner is chatting: the chatbot steps aside and passes messages on. */
export function ownerIsLive(ownerActiveAt: string | null | undefined, now = Date.now()) {
  const t = ownerActiveAt ? Date.parse(ownerActiveAt) : NaN;
  return Number.isFinite(t) && now - t < OWNER_LIVE_MINUTES * 60_000;
}
