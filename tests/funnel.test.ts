import { test } from "node:test";
import assert from "node:assert/strict";

test("paste attempts keep only the site's host", async () => {
  const { attemptHost } = await import("../src/lib/funnel");
  assert.equal(attemptHost("https://www.Shop.com/products/a?ref=x"), "shop.com");
  assert.equal(attemptHost("shop.co.uk"), "shop.co.uk");
});

test("each step's rate is out of the step above it", async () => {
  const { stepRate } = await import("../src/lib/funnel");
  assert.equal(stepRate(12, 40), "30%");
  assert.equal(stepRate(5, 0), "");
  assert.equal(stepRate(5, null), "");
});

test("only listed emails may open /ops", async () => {
  const { isOpsEmail } = await import("../src/lib/funnel");
  process.env.OPS_EMAILS = "Founder@Example.com, other@example.com";
  assert.equal(isOpsEmail("founder@example.com"), true);
  assert.equal(isOpsEmail("someone@example.com"), false);
  assert.equal(isOpsEmail(null), false);
  delete process.env.OPS_EMAILS;
  assert.equal(isOpsEmail("founder@example.com"), false);
});
