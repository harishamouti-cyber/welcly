import type { SetupState } from "./types";

export const OFFER_CODE = /^[A-Za-z0-9_-]{2,30}$/;

/** The owner's discount for shoppers about to leave, as one line, or null when not set. */
export function leaveOffer(setup: SetupState | null | undefined) {
  const code = setup?.leave_offer_code?.trim();
  if (!code || !OFFER_CODE.test(code)) return null;
  const what = setup?.leave_offer_text?.trim().replace(/[.!]+$/, "");
  return `Before you go: ${what ? `${what} with` : "use"} code ${code} at checkout.`;
}

/** Validated discount code from shop setup, or null when unset/invalid. */
export function leaveOfferCode(setup: SetupState | null | undefined): string | null {
  const code = setup?.leave_offer_code?.trim();
  return code && OFFER_CODE.test(code) ? code : null;
}

/**
 * Builds Shopify's native one-click discount-apply URL:
 *   https://<shop>/discount/<CODE>?redirect=/cart
 * Strictly enforces https:// and a valid code; returns null for invalid hosts or codes.
 */
export function shopifyDiscountUrl(
  code: string | null | undefined,
  originOrDomain: string | null | undefined,
): string | null {
  const cleanCode = code?.trim();
  if (!cleanCode || !OFFER_CODE.test(cleanCode)) return null;
  const raw = originOrDomain?.trim();
  if (!raw) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname || !u.hostname.includes(".")) return null;
    return `https://${u.host}/discount/${encodeURIComponent(cleanCode)}?redirect=/cart`;
  } catch {
    return null;
  }
}
