import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const apronUrl = "https://lili.example/products/linen-apron";
const item = (title: string, url: string) => ({
  id: url,
  kind: "product" as const,
  title,
  url,
  image: null,
  price: "£38",
  price_raw: "38",
  variant: null,
  description: null,
  fetched_at: "",
});
const catalog = [item("Linen Apron", apronUrl), item("Botanical Print", "https://lili.example/products/botanical-print")];
const apronPage = {
  url: apronUrl,
  title: "Linen Apron | Lili Studio",
  text: "Linen Apron. Made from 100% European linen. Fits true to size, with an adjustable neck strap. Machine wash at 30 degrees. 2 in stock.",
};

test("suggestions on a product page come only from what that page says", async () => {
  const { productPageQuestions } = await import("../src/lib/page-questions");
  assert.deepEqual(productPageQuestions(apronPage, catalog), [
    "How does the Linen Apron fit?",
    "What is the Linen Apron made of?",
    "How do I care for the Linen Apron?",
  ]);
  // "2 in stock" is not a measurement, "made in" is not a material, and nothing about food.
  const q = productPageQuestions({ ...apronPage, text: "Made in England. 2 in stock. Vegan and gluten-free friendly packaging." }, catalog);
  assert.deepEqual(q, []);
});

test("approved questions come first, without repeats, at most three", async () => {
  const { productPageQuestions } = await import("../src/lib/page-questions");
  const q = productPageQuestions(apronPage, catalog, [{ question: "Does it have pockets?" }, { question: "How does the Linen Apron fit?" }]);
  assert.deepEqual(q, ["Does it have pockets?", "How does the Linen Apron fit?", "What is the Linen Apron made of?"]);
});

test("nothing on pages that aren't products, or pages Welcly hasn't read", async () => {
  const { productPageQuestions } = await import("../src/lib/page-questions");
  assert.deepEqual(productPageQuestions({ ...apronPage, url: "https://lili.example/about" }, catalog), []);
  assert.deepEqual(productPageQuestions(null, catalog), []);
});

test("names read naturally, long names become 'it'", async () => {
  const { shortName } = await import("../src/lib/page-questions");
  assert.equal(shortName("Linen Apron – Sage | Lili Studio"), "the Linen Apron");
  assert.equal(shortName("The Wanderer Tote"), "The Wanderer Tote");
  assert.equal(shortName("Hand-printed organic cotton botanical tea towel set of three"), "it");
});

test("a page is found however its address was stored", async () => {
  const { pageUrlCandidates } = await import("../src/lib/store");
  assert.deepEqual(pageUrlCandidates("https://lili.example/products/linen-apron/?variant=1#top"), [
    "https://lili.example/products/linen-apron/?variant=1",
    "https://lili.example/products/linen-apron",
    "https://lili.example/products/linen-apron/",
  ]);
  assert.deepEqual(pageUrlCandidates("not a url"), []);
});

test("each suggestion has an answer waiting on the page", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const { productPageQuestions } = await import("../src/lib/page-questions");
  const shop = { ...demoShop, id: "lili", slug: "lili", name: "Lili Studio", catalog, starter_questions: [] };
  const pages = [{ id: "p", shop_id: "lili", fetched_at: "", ...apronPage }];
  for (const q of productPageQuestions(apronPage, catalog)) {
    const a = await answerQuestion(shop as never, pages as never, q, { searchOnly: true, pageUrl: apronUrl });
    assert.equal(a.unknown, false, `${q} -> ${a.content}`);
  }
});
