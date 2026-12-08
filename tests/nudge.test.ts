import test from "node:test";
import assert from "node:assert/strict";
import {
  canShowNudge,
  compileNudgeScript,
  DAY_MS,
  isCartPath,
  isCheckoutOrThankYouPath,
  isProductPath,
  MIN_PAGE_AGE_MS,
  type NudgeEligibilityInput,
} from "../src/lib/nudge";
import {
  leaveOffer,
  leaveOfferConfig,
  offerStatsSummary,
  recordOfferEvent,
} from "../src/lib/offer";
import { GET as embedJs } from "../src/app/embed.js/route";

const baseState = (over: Partial<NudgeEligibilityInput> = {}): NudgeEligibilityInput => ({
  now: 100_000,
  loadedAt: 90_000, // 10s on page
  paused: false,
  chatOpen: false,
  nudgeOpen: false,
  seenSession: false,
  lastShownAt: null,
  pathname: "/products/linen-shirt",
  pages: "all",
  trigger: "leaving",
  allowCheckout: false,
  ...over,
});

test("nudge rules: never in first 8 seconds, once per session, once per 24h", () => {
  assert.equal(canShowNudge(baseState()), true);
  assert.equal(canShowNudge(baseState({ now: 90_000 + MIN_PAGE_AGE_MS - 1 })), false);
  assert.equal(canShowNudge(baseState({ now: 90_000 + MIN_PAGE_AGE_MS })), true);
  assert.equal(canShowNudge(baseState({ seenSession: true })), false);
  assert.equal(canShowNudge(baseState({ lastShownAt: 100_000 - DAY_MS + 1000 })), false);
  assert.equal(canShowNudge(baseState({ lastShownAt: 100_000 - DAY_MS })), true);
});

test("nudge rules: never when chat is open, shop is paused, or another nudge is visible", () => {
  assert.equal(canShowNudge(baseState({ chatOpen: true })), false);
  assert.equal(canShowNudge(baseState({ paused: true })), false);
  assert.equal(canShowNudge(baseState({ nudgeOpen: true })), false);
});

test("nudge rules: blocked on checkout and thank-you pages unless allowed", () => {
  for (const path of ["/checkout", "/checkouts/c/123", "/thank-you", "/order-received/99", "/orders/1234"]) {
    assert.equal(isCheckoutOrThankYouPath(path), true, path);
    assert.equal(canShowNudge(baseState({ pathname: path, allowCheckout: false })), false, path);
    assert.equal(canShowNudge(baseState({ pathname: path, allowCheckout: true })), true, path);
  }
});

test("nudge rules: product-pages-only scope and cart-page trigger", () => {
  assert.equal(isProductPath("/products/mug"), true);
  assert.equal(isProductPath("/about"), false);
  assert.equal(canShowNudge(baseState({ pathname: "/about", pages: "products" })), false);
  assert.equal(canShowNudge(baseState({ pathname: "/products/mug", pages: "products" })), true);

  assert.equal(isCartPath("/cart"), true);
  assert.equal(isCartPath("/cart/"), true);
  assert.equal(isCartPath("/basket"), true);
  assert.equal(canShowNudge(baseState({ pathname: "/products/mug", trigger: "cart" })), false);
  assert.equal(canShowNudge(baseState({ pathname: "/cart", trigger: "cart" })), true);
});

test("offer copy, config, and counters are accurate and honest", () => {
  assert.equal(
    leaveOffer({ leave_offer_code: "WELCOME10", leave_offer_text: "10% off" }),
    "Before you go: 10% off. Code from the shop: WELCOME10",
  );
  assert.equal(leaveOffer({ leave_offer_code: "WELCOME10" }), "Code from the shop: WELCOME10");
  assert.equal(leaveOffer({ leave_offer_code: "bad code!" }), null);

  const cfg = leaveOfferConfig({
    leave_offer_code: "SAVE15",
    leave_offer_trigger: "idle",
    leave_offer_pages: "products",
    leave_offer_allow_checkout: true,
  });
  assert.deepEqual(cfg, {
    code: "SAVE15",
    text: "Code from the shop: SAVE15",
    trigger: "idle",
    pages: "products",
    allowCheckout: true,
  });

  let setup = recordOfferEvent(undefined, "offer_shown");
  setup = recordOfferEvent(setup, "offer_shown");
  setup = recordOfferEvent(setup, "offer_clicked");
  setup = recordOfferEvent(setup, "offer_copied");
  assert.equal(setup.offer_shown, 2);
  assert.equal(setup.offer_clicked, 1);
  assert.equal(setup.offer_copied, 1);
  assert.equal(offerStatsSummary(setup), "Shown 2 times, clicked 1 time, code copied 1 time.");
  assert.equal(offerStatsSummary(undefined), null);
});

test("compiled nudge module embeds cleanly in /embed.js and stays under the size budget", async () => {
  const compiled = compileNudgeScript();
  assert.match(compiled, /^function initNudge\(/);
  assert.match(compiled, /864e5/);
  assert.match(compiled, /Escape/);
  assert.match(compiled, /Copy code/);

  const res = await embedJs();
  const body = await res.text();
  const bytes = Buffer.byteLength(body, "utf8");
  assert.ok(bytes < 9728, `embed.js too large: ${bytes} bytes (limit 9728)`);
  assert.match(body, /initNudge/);
  assert.match(body, /prefers-reduced-motion:reduce/);
});
