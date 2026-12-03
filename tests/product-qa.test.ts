import assert from "node:assert/strict";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

test("product questions: private details removed, only real questions kept", async () => {
  const { redact, publishable, productPath } = await import("../src/lib/product-qa");
  assert.equal(redact("Email me at ana@example.com or +44 7700 900111"), "Email me at [email] or [number]");
  assert.equal(publishable("Does this shirt run small?"), true);
  assert.equal(publishable("hi"), false);
  assert.equal(publishable("Is it here? my email is ana@example.com"), false, "never publish personal details");
  assert.equal(publishable("Where is order 123456789?"), false);
  assert.equal(productPath("https://shop.example/Products/Linen-Shirt/?variant=2#x"), "/products/linen-shirt");
});

test("saved for the product, counted when asked again, shown only after approval", async () => {
  const { recordProductQuestion, approvedFor, listProductQa, updateProductQa } = await import("../src/lib/product-qa");
  const shopId = `pqa-${Date.now()}`;
  const url = "https://shop.example/products/linen-shirt";
  const q = { shopId, productUrl: url, productTitle: "Linen shirt", question: "Does it run small?", answer: "It runs true to size." };
  await recordProductQuestion(q);
  await recordProductQuestion({ ...q, question: "does it run SMALL" });
  const [item] = await listProductQa(shopId);
  assert.equal(item.asked, 2);
  assert.deepEqual(await approvedFor(shopId, url), [], "nothing public before approval");
  await updateProductQa(shopId, item.id, { status: "approved" });
  assert.deepEqual(await approvedFor(shopId, `${url}?variant=9`), [{ question: "Does it run small?", answer: "It runs true to size." }]);
  assert.deepEqual(await approvedFor(shopId, "https://shop.example/products/other"), []);
});

test("the widget fills the product page spot safely (text only)", async () => {
  const { GET } = await import("../src/app/embed.js/route");
  const js = await (await GET()).text();
  assert.match(js, /\[data-welcly-qa\]/);
  assert.match(js, /S\.textContent=i\.question;P\.textContent=i\.answer/);
  assert.doesNotMatch(js, /innerHTML=i\./);
});
