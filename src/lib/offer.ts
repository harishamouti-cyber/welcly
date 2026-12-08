import type { SetupState } from "./types";

export const OFFER_CODE = /^[A-Za-z0-9_-]{2,30}$/;

export type LeaveOfferTrigger = "leaving" | "idle" | "cart";
export type LeaveOfferPages = "all" | "products";
export type OfferEventKind = "offer_shown" | "offer_clicked" | "offer_copied";

export type LeaveOfferConfig = {
  code: string;
  text: string;
  trigger: LeaveOfferTrigger;
  pages: LeaveOfferPages;
  allowCheckout: boolean;
};

/**
 * The owner's discount for shoppers about to leave, as one plain-English line, or null when not set.
 * Welcly cannot verify codes against the shop's checkout, so the copy states clearly that the code
 * comes from the shop rather than claiming it is guaranteed to work.
 */
export function leaveOffer(setup: SetupState | null | undefined): string | null {
  const code = setup?.leave_offer_code?.trim();
  if (!code || !OFFER_CODE.test(code)) return null;
  const what = setup?.leave_offer_text?.trim().replace(/[.!]+$/, "");
  return what
    ? `Before you go: ${what}. Code from the shop: ${code}`
    : `Code from the shop: ${code}`;
}

export function leaveOfferConfig(setup: SetupState | null | undefined): LeaveOfferConfig | null {
  const text = leaveOffer(setup);
  const code = setup?.leave_offer_code?.trim();
  if (!text || !code) return null;
  const trigger: LeaveOfferTrigger =
    setup?.leave_offer_trigger === "idle" || setup?.leave_offer_trigger === "cart"
      ? setup.leave_offer_trigger
      : "leaving";
  const pages: LeaveOfferPages =
    setup?.leave_offer_pages === "products" ? "products" : "all";
  return {
    code,
    text,
    trigger,
    pages,
    allowCheckout: setup?.leave_offer_allow_checkout === true,
  };
}

/** Increments lightweight PII-free offer nudge counters inside shop.setup. */
export function recordOfferEvent(
  current: SetupState | undefined,
  kind: OfferEventKind,
): SetupState {
  const setup: SetupState = { ...(current || {}) };
  if (kind === "offer_shown") setup.offer_shown = (setup.offer_shown || 0) + 1;
  else if (kind === "offer_clicked") setup.offer_clicked = (setup.offer_clicked || 0) + 1;
  else if (kind === "offer_copied") setup.offer_copied = (setup.offer_copied || 0) + 1;
  return setup;
}

/** Plain-English summary of offer nudge stats, or null when nothing has been recorded yet. */
export function offerStatsSummary(setup: SetupState | null | undefined): string | null {
  const shown = setup?.offer_shown || 0;
  const clicked = setup?.offer_clicked || 0;
  const copied = setup?.offer_copied || 0;
  if (!shown && !clicked && !copied) return null;
  const parts = [`Shown ${shown.toLocaleString("en-GB")} ${shown === 1 ? "time" : "times"}`];
  if (clicked > 0) parts.push(`clicked ${clicked.toLocaleString("en-GB")} ${clicked === 1 ? "time" : "times"}`);
  parts.push(`code copied ${copied.toLocaleString("en-GB")} ${copied === 1 ? "time" : "times"}`);
  return `${parts.join(", ")}.`;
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
