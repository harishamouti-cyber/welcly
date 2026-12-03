import assert from "node:assert/strict";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

// Abandoned carts
test("the follow-up goes once, 3 hours to 3 days after the cart, only with consent and no order", async () => {
  const { dueForFollowup } = await import("../src/lib/cart-followup");
  const now = Date.parse("2026-12-04T12:00:00Z");
  const cart = { platform: "shopify" as const, items: [{ title: "Linen shirt - M", quantity: 1 }], total: 4900, currency: "GBP", cart_url: "https://shop.example/cart" };
  const base = { cart, cart_at: "2026-12-04T08:00:00Z", cart_reminded_at: null, converted_at: null, handoff_email: "ana@example.com" };
  assert.equal(dueForFollowup(base, now), true);
  assert.equal(dueForFollowup({ ...base, cart_at: "2026-12-04T10:30:00Z" }, now), false, "too soon");
  assert.equal(dueForFollowup({ ...base, cart_at: "2026-11-30T10:00:00Z" }, now), false, "too late");
  assert.equal(dueForFollowup({ ...base, cart_reminded_at: "2026-12-04T11:00:00Z" }, now), false, "never twice");
  assert.equal(dueForFollowup({ ...base, converted_at: "2026-12-04T09:00:00Z" }, now), false, "they bought");
  assert.equal(dueForFollowup({ ...base, handoff_email: null }, now), false, "no consent");
  assert.equal(dueForFollowup({ ...base, cart: { ...cart, items: [] } }, now), false, "empty cart");
});

test("carts reported by a page are cleaned, and links only go back to the shop's own site", async () => {
  const { cleanCart } = await import("../src/lib/cart-followup");
  const c = cleanCart({ platform: "shopify", items: [{ title: "<b>Mug</b>  ", quantity: 300 }, { title: "", quantity: 1 }], total: 1400.6, currency: "GBP", cart_url: "https://evil.example/phish" }, "https://shop.example");
  assert.deepEqual(c?.items, [{ title: "Mug", quantity: 99 }]);
  assert.equal(c?.total, 1401);
  assert.equal(c?.cart_url, "https://shop.example/cart", "a foreign link becomes the shop's own cart");
  assert.equal(cleanCart({ platform: "shopify", items: [] }, "https://shop.example"), null);
  assert.equal(cleanCart({ platform: "shopify", items: [{ title: "x", quantity: 1 }], currency: "pounds" }, "https://shop.example")?.currency, null);
});

test("the email lists the items, links back, says why it came, and escapes everything", async () => {
  const { followupEmail } = await import("../src/lib/cart-followup");
  const e = followupEmail({ shopName: "Oak & Thread", botName: "Mae", siteUrl: "https://shop.example", cart: { platform: "shopify", items: [{ title: "Linen <shirt>", quantity: 2 }], total: 9800, currency: "GBP", cart_url: "https://shop.example/cart" } });
  assert.match(e.subject, /Oak & Thread cart is saved/);
  assert.match(e.text, /- 2 × Linen <shirt>/);
  assert.match(e.text, /Total: £98\.00/);
  assert.match(e.text, /one email because you chatted with Mae/);
  assert.match(e.html, /Linen &lt;shirt&gt;/);
  assert.doesNotMatch(e.html, /<shirt>/);
  assert.match(e.html, /href="https:\/\/shop\.example\/cart"/);
});

test("the widget reports the cart only after consent, for Shopify and WooCommerce", async () => {
  const { GET } = await import("../src/app/embed.js/route");
  const js = await (await GET()).text();
  assert.match(js, /welclyConsent/);
  assert.match(js, /\/cart\.js/);
  assert.match(js, /\/wp-json\/wc\/store\/v1\/cart/);
  // The cart function returns at once unless a consent record exists.
  assert.match(js, /if\(!g\|\|Date\.now\(\)-g\.t>2592e5\)return;/);
  assert.ok(Buffer.byteLength(js) < 9216);
});

// Activity log
test("the activity log never keeps secret values", async () => {
  const { safeDetails, recordAudit, listAudit } = await import("../src/lib/audit");
  assert.deepEqual(safeDetails({ fields: ["name", "tone"], token: "abc", app_secret: "x", api_key_hash: "h", channel: "whatsapp" }), { fields: ["name", "tone"], channel: "whatsapp" });
  const shop = { id: `audit-${Date.now()}` };
  await recordAudit(shop, "settings.updated", { fields: ["greeting"], token: "secret" }, { id: "u1", email: "owner@example.com" });
  await recordAudit(shop, "channel.connected", { channel: "whatsapp" }, null);
  const rows = await listAudit(shop.id);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].action, "channel.connected");
  assert.equal(rows[0].actor_email, "draft owner");
  assert.deepEqual(rows[1].details, { fields: ["greeting"] });
});

// Two-step login
test("Studio asks for the code only when two-step login is on and not yet passed", async () => {
  const { needsSecondStep } = await import("../src/lib/security");
  const client = (current: string, next: string, fail = false) =>
    ({
      auth: {
        mfa: {
          getAuthenticatorAssuranceLevel: async () =>
            fail ? { data: null, error: new Error("x") } : { data: { currentLevel: current, nextLevel: next }, error: null },
        },
      },
    }) as never;
  assert.equal(await needsSecondStep(client("aal1", "aal1")), false, "two-step off");
  assert.equal(await needsSecondStep(client("aal1", "aal2")), true, "code still needed");
  assert.equal(await needsSecondStep(client("aal2", "aal2")), false, "code given");
  assert.equal(await needsSecondStep(client("aal1", "aal2", true)), false, "lookup failed: fall back to normal sign-in rules");
  assert.equal(await needsSecondStep(null), false, "no sign-in system (local)");
});
