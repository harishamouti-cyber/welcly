import type { SetupState } from "./types";

export const OFFER_CODE = /^[A-Za-z0-9_-]{2,30}$/;

/** The owner's discount for shoppers about to leave, as one line, or null when not set. */
export function leaveOffer(setup: SetupState | null | undefined) {
  const code = setup?.leave_offer_code?.trim();
  if (!code || !OFFER_CODE.test(code)) return null;
  const what = setup?.leave_offer_text?.trim().replace(/[.!]+$/, "");
  return `Before you go: ${what ? `${what} with` : "use"} code ${code} at checkout.`;
}
