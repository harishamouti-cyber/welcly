import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const page = (url: string, title: string, text: string) => ({ id: url, shop_id: "s", url, title, fetched_at: "", text });
const item = (title: string, url: string, price: string) => ({ title, url, price, price_raw: null });

test("a product list price that isn't on the product's page is flagged", async () => {
  const { findPriceMismatches } = await import("../src/lib/conflicts");
  const pages = [
    page("https://lili.example/products/linen-apron", "Linen Apron", "Linen Apron. £42.00. Made from linen. You may also like: Tote £20."),
    page("https://lili.example/products/tote/", "Tote", "Canvas Tote. £20. Sale! Was £25."),
    page("https://lili.example/products/print", "Print", "Botanical print, A4."),
  ];
  const catalog = [
    item("Linen Apron", "https://lili.example/products/linen-apron", "£38.00"),
    item("Canvas Tote", "https://lili.example/products/tote", "£20.00"), // same price, trailing slash
    item("Botanical Print", "https://lili.example/products/print", "£15"), // page shows no price
  ];
  const found = findPriceMismatches(catalog, pages);
  assert.equal(found.length, 1);
  assert.equal(found[0].topic, "Price of Linen Apron");
  assert.deepEqual(found[0].values.map((v) => v.value), ["£38", "£42"]);
  assert.match(found[0].values[1].quote, /£42\.00/);
});

test("prices with thousands and pence compare as numbers", async () => {
  const { findPriceMismatches } = await import("../src/lib/conflicts");
  const pages = [page("https://shop.example/products/sofa", "Sofa", "Oak sofa $1,249.50 in stock.")];
  assert.equal(findPriceMismatches([item("Sofa", "https://shop.example/products/sofa", "$1249.5")], pages).length, 0);
});

test("only questions about the product count as a gap in its page", async () => {
  const { productGapQuestion } = await import("../src/lib/product-qa");
  assert.equal(productGapQuestion("Does the apron have pockets?"), true);
  assert.equal(productGapQuestion("Is it machine washable?"), true);
  assert.equal(productGapQuestion("Do you ship to Canada?"), false);
  assert.equal(productGapQuestion("Can I return it?"), false);
  assert.equal(productGapQuestion("pockets"), false); // not a question
});

test("an unanswered product question can't be shown on the page, and is never public", async () => {
  const { recordProductQuestion, listProductQa, updateProductQa, approvedFor } = await import("../src/lib/product-qa");
  const shopId = "gap-shop";
  const url = "https://lili.example/products/linen-apron";
  await recordProductQuestion({ shopId, productUrl: url, productTitle: "Linen Apron", question: "Does the apron have pockets?", answer: "" });
  const [gap] = await listProductQa(shopId);
  assert.equal(gap.answer, "");
  await assert.rejects(updateProductQa(shopId, gap.id, { status: "approved" }), /Write an answer/);
  assert.deepEqual(await approvedFor(shopId, url), []);
  await updateProductQa(shopId, gap.id, { status: "approved", answer: "Yes, two front pockets." });
  assert.deepEqual(await approvedFor(shopId, url), [{ question: "Does the apron have pockets?", answer: "Yes, two front pockets." }]);
});
