import test from "node:test";
import assert from "node:assert/strict";
import { demoPages, demoShop } from "../src/lib/demo";
import {
  compareProductsAnswer,
  parseShopifyProductsJson,
} from "../src/lib/catalog";
import type { CatalogItem, Shop, SourcePage } from "../src/lib/types";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of [
  "TOKENROUTER_API_KEY",
  "LLM_API_KEY",
  "AZURE_OPENAI_API_KEY",
  "ORCAROUTER_API_KEY",
  "AGENTROUTER_API_KEY",
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "OPENROUTER_API_KEY",
]) {
  delete process.env[key];
}

async function loadModules() {
  const [
    { answerQuestion },
    { buildTrustQuestions, runTrustCheck },
    { setProviderFetch },
    { GET: embedGet },
  ] = await Promise.all([
    import("../src/lib/answers"),
    import("../src/lib/trust-report"),
    import("../src/lib/providers"),
    import("../src/app/embed.js/route"),
  ]);
  return { answerQuestion, buildTrustQuestions, runTrustCheck, setProviderFetch, embedGet };
}

test("Trust report generates known + 10 unanswerable checks and confirms 0 made up", async () => {
  const { buildTrustQuestions, runTrustCheck } = await loadModules();
  const qs = buildTrustQuestions(demoPages, demoShop.catalog || []);
  const known = qs.filter((q) => !q.expectUnknown);
  const unknown = qs.filter((q) => q.expectUnknown);
  assert.ok(known.length >= 4);
  assert.equal(unknown.length, 10);

  const report = await runTrustCheck(demoShop, demoPages);
  assert.equal(report.unknown_total, 10);
  assert.equal(report.unknown_passed, 10);
  assert.equal(report.made_up, 0);
  assert.ok(report.known_passed > 0);
  // Every shop question it couldn't answer is listed, so the owner can answer it in the Studio.
  assert.equal(report.missed?.length, Math.min(8, report.known_total - report.known_passed));
});

test("searchOnly mode answers from stored quotes without calling the LLM", async () => {
  const { answerQuestion, setProviderFetch } = await loadModules();
  let llmCalled = false;
  process.env.TOKENROUTER_API_KEY = "test-key";
  setProviderFetch(async () => {
    llmCalled = true;
    return new Response("{}", { status: 200 });
  });
  try {
    const reply = await answerQuestion(demoShop, demoPages, "Do you ship to Canada?", {
      searchOnly: true,
    });
    assert.equal(llmCalled, false);
    assert.equal(reply.unknown, false);
    assert.match(reply.content, /Canada/i);
    assert.ok(reply.sources.length > 0);
  } finally {
    setProviderFetch(null);
    delete process.env.TOKENROUTER_API_KEY;
  }
});

test("page awareness resolves 'this item' against the product the shopper is viewing", async () => {
  const { answerQuestion } = await loadModules();
  const catalog: CatalogItem[] = [
    {
      id: "jacket-1",
      kind: "product",
      title: "Waxed Canvas Jacket",
      url: "https://shop.example/products/waxed-canvas-jacket",
      image: null,
      price: "$185.00",
      price_raw: "185.00",
      variant: "Navy · Olive · S · M · L",
      description: "Water-resistant cotton canvas jacket available in Navy and Olive.",
      fetched_at: "2026-11-30T00:00:00Z",
      available: true,
      variant_id: "44112233",
    },
  ];
  const shop: Shop = { ...demoShop, id: "page-aware-shop", catalog };
  const pages: SourcePage[] = [
    {
      id: "p-jacket",
      shop_id: shop.id,
      url: "https://shop.example/products/waxed-canvas-jacket",
      title: "Waxed Canvas Jacket",
      text: "Waxed Canvas Jacket is available in Navy and Olive in sizes S, M, and L for $185.00.",
      fetched_at: "2026-11-30T00:00:00Z",
    },
  ];
  const reply = await answerQuestion(shop, pages, "Does this come in Olive?", {
    pageUrl: "https://shop.example/products/waxed-canvas-jacket",
  });
  assert.equal(reply.unknown, false);
  assert.match(reply.content, /Olive/i);
  assert.ok(reply.sources.length > 0);
});

test("size advisor prioritizes the shop's size chart for measurement questions", async () => {
  const { answerQuestion } = await loadModules();
  const pages: SourcePage[] = [
    {
      id: "p-size",
      shop_id: demoShop.id,
      url: "https://shop.example/pages/size-guide",
      title: "Size guide",
      text: "Chest sizing: Small 36-38 inches, Medium 38-40 inches, Large 40-42 inches.",
      fetched_at: "2026-11-30T00:00:00Z",
    },
  ];
  const reply = await answerQuestion(
    demoShop,
    pages,
    "My chest is 39 inches, what size should I get?",
  );
  assert.equal(reply.unknown, false);
  assert.match(reply.content, /Medium|38-40/i);
  assert.equal(reply.sources[0]?.title, "Size guide");
});

test("product comparison compares two catalog items side-by-side without inventing specs", async () => {
  const { answerQuestion } = await loadModules();
  const direct = compareProductsAnswer(
    "What's the difference between House espresso and Enamel mug?",
    demoShop.catalog || [],
  );
  assert.ok(direct);
  assert.equal(direct.items.length, 2);
  assert.match(direct.content, /House espresso/);
  assert.match(direct.content, /Enamel mug/);

  const reply = await answerQuestion(
    demoShop,
    demoPages,
    "Compare House espresso and Enamel mug",
  );
  assert.equal(reply.unknown, false);
  assert.equal(reply.cards?.length, 2);
  assert.match(reply.content, /£9\.50/);
  assert.match(reply.content, /£14\.00/);
});

test("Shopify parser captures first available variant_id for add-to-cart and out-of-stock offers email capture", async () => {
  const { answerQuestion } = await loadModules();
  const parsed = parseShopifyProductsJson(
    {
      products: [
        {
          id: 500,
          title: "Linen Shirt",
          handle: "linen-shirt",
          variants: [
            { id: 9001, title: "Small", price: "68.00", available: false },
            { id: 9002, title: "Medium", price: "68.00", available: true },
          ],
        },
        {
          id: 501,
          title: "Sold Out Cap",
          handle: "sold-out-cap",
          variants: [{ id: 9003, title: "One Size", price: "28.00", available: false }],
        },
      ],
    },
    "https://shop.example",
    "2026-11-30T00:00:00Z",
    "USD",
  );
  assert.equal(parsed[0].variant_id, "9002");
  assert.equal(parsed[1].available, false);

  const oosShop: Shop = { ...demoShop, id: "oos-shop", catalog: parsed };
  const oosReply = await answerQuestion(oosShop, demoPages, "Is Sold Out Cap in stock?");
  assert.equal(oosReply.unknown, false);
  assert.equal(oosReply.prompt, "email");
  assert.equal(oosReply.ask_contact, true);
  assert.match(oosReply.content, /Sold Out Cap/);
  assert.match(oosReply.content, /email/i);
});

test("embed widget passes current page URL and gates proactive prompt on opt-in + sessionStorage", async () => {
  const { embedGet } = await loadModules();
  const js = await (await embedGet()).text();
  assert.match(js, /encodeURIComponent\(location\.href\)/);
  assert.match(js, /proactive_enabled/);
  assert.match(js, /sessionStorage/);
  assert.match(js, /products\?/); // product pages (plus checkout, cart and pricing)
  assert.match(js, /checkout\|cart/);
});
