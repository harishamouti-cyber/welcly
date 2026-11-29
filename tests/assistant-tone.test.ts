import test from "node:test";
import assert from "node:assert/strict";
import { smallTalkReply, stripEmojis } from "../src/lib/answer-polish";
import { demoPages, demoShop } from "../src/lib/demo";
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

async function loadChat() {
  const [{ answerQuestion }, { setProviderFetch }] = await Promise.all([
    import("../src/lib/answers"),
    import("../src/lib/providers"),
  ]);
  return { answerQuestion, setProviderFetch };
}

const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u;

const shopWithCatalog: Shop = {
  ...demoShop,
  id: "tone-test-shop",
  slug: "tone-test-shop",
  catalog: [
    ...(demoShop.catalog || []),
    {
      id: "northbank-decaf",
      kind: "product",
      title: "Swiss Water Decaf",
      url: "/demo-shop",
      image: null,
      price: "£9.00",
      price_raw: "9.00",
      variant: "250g · Whole bean",
      description: "Smooth decaf with cocoa notes.",
      fetched_at: "2026-11-01T00:00:00.000Z",
    },
  ] as CatalogItem[],
};

test("small talk gets warm, varied human replies and steers back to the shop", async () => {
  const { answerQuestion } = await loadChat();
  const hi1 = await answerQuestion(demoShop, demoPages, "hi");
  const hi2 = await answerQuestion(demoShop, demoPages, "hello!");
  assert.equal(hi1.unknown, false);
  assert.match(hi1.content, /Northbank Coffee/);
  assert.doesNotMatch(hi1.content, /leave your email/i);
  assert.notEqual(hi1.content, hi2.content);
  assert.equal(EMOJI_RE.test(hi1.content), false);

  const how1 = await answerQuestion(demoShop, demoPages, "how are you?");
  const how2 = await answerQuestion(demoShop, demoPages, "how are you?");
  assert.equal(how1.unknown, false);
  assert.match(how1.content, /thanks|thank you/i);
  assert.notEqual(how1.content, how2.content);
  assert.equal(EMOJI_RE.test(how1.content), false);

  const thanks = await answerQuestion(demoShop, demoPages, "thanks!");
  assert.equal(thanks.unknown, false);
  assert.match(thanks.content, /welcome|help|anytime/i);

  const bot = await answerQuestion(demoShop, demoPages, "are you a bot?");
  assert.equal(bot.unknown, false);
  assert.match(bot.content, /AI assistant/i);
  assert.match(bot.content, /Northbank Coffee/);

  // Greeting attached to a real shop question must NOT be swallowed as pure small talk.
  assert.equal(smallTalkReply("hi, do you ship to Canada?", demoShop.name, "Mae"), null);
  const mixed = await answerQuestion(demoShop, demoPages, "hi, do you ship to Canada?");
  assert.equal(mixed.unknown, false);
  assert.match(mixed.content, /Canada/i);
  assert.ok(mixed.sources.length > 0);
});

test("natural fact answers cite verified sources and strip any emojis from LLM replies", async () => {
  const { answerQuestion, setProviderFetch } = await loadChat();
  const prevKey = process.env.TOKENROUTER_API_KEY;
  process.env.TOKENROUTER_API_KEY = "test-key";
  setProviderFetch(async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                unknown: false,
                answer:
                  "Yes, we ship to Canada! 😊 Delivery costs £12 and usually takes 7 to 10 working days. ☕",
                citations: [
                  {
                    page_id: demoPages[1].id,
                    quote: "Delivery to Canada costs £12 and usually takes 7 to 10 working days.",
                  },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  try {
    const reply = await answerQuestion(
      { ...demoShop, id: "tone-fact-shop" },
      demoPages,
      "Do you ship to Canada and how much is it?",
    );
    assert.equal(reply.unknown, false);
    assert.match(reply.content, /£12/);
    assert.match(reply.content, /7 to 10 working days/);
    assert.equal(EMOJI_RE.test(reply.content), false);
    assert.ok(reply.sources.length >= 1);
    assert.match(reply.sources[0].url, /\/demo-shop\/shipping/);
  } finally {
    setProviderFetch(null);
    if (prevKey === undefined) delete process.env.TOKENROUTER_API_KEY;
    else process.env.TOKENROUTER_API_KEY = prevKey;
  }
});

test("unsupported facts invented by the model are rejected and fall back to verified page text", async () => {
  const { answerQuestion, setProviderFetch } = await loadChat();
  const prevKey = process.env.TOKENROUTER_API_KEY;
  process.env.TOKENROUTER_API_KEY = "test-key";
  setProviderFetch(async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                unknown: false,
                answer: "Canada shipping is £99 and arrives in 24 hours.",
                citations: [
                  {
                    page_id: demoPages[1].id,
                    quote: "Delivery to Canada costs £12 and usually takes 7 to 10 working days.",
                  },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  try {
    const reply = await answerQuestion(
      { ...demoShop, id: "tone-guard-shop" },
      demoPages,
      "How much is delivery to Canada?",
    );
    assert.equal(reply.unknown, false);
    assert.doesNotMatch(reply.content, /£99/);
    assert.match(reply.content, /£12/);
  } finally {
    setProviderFetch(null);
    if (prevKey === undefined) delete process.env.TOKENROUTER_API_KEY;
    else process.env.TOKENROUTER_API_KEY = prevKey;
  }
});

test("unknown questions get a warm human handoff asking for an email with no emojis", async () => {
  const { answerQuestion } = await loadChat();
  const reply = await answerQuestion(
    demoShop,
    demoPages,
    "Do you offer wholesale espresso machine servicing in Glasgow?",
  );
  assert.equal(reply.unknown, true);
  assert.match(reply.content, /not sure|wrong information/i);
  assert.match(reply.content, /email/i);
  assert.equal(EMOJI_RE.test(reply.content), false);
});

test("product type questions suggest matching products and ask a helpful follow-up question", async () => {
  const { answerQuestion } = await loadChat();
  const productPages: SourcePage[] = [
    {
      id: "prod-page-1",
      shop_id: shopWithCatalog.id,
      url: "https://northbank.example/products.json",
      title: "Products",
      text: [
        "Product: House espresso, options 250g · Whole bean, price £9.50, Chocolate and toasted hazelnut.",
        "Product: Swiss Water Decaf, options 250g · Whole bean, price £9.00, Smooth decaf with cocoa notes.",
      ].join("\n"),
      fetched_at: "2026-11-01T00:00:00.000Z",
    },
  ];
  const reply = await answerQuestion(
    shopWithCatalog,
    productPages,
    "Do you have any whole bean options?",
  );
  assert.equal(reply.unknown, false);
  assert.ok((reply.cards || []).length >= 2);
  assert.match(reply.content, /\?/);
  assert.equal(EMOJI_RE.test(reply.content), false);
});

test("non-English questions retrieve shop pages and reply in the customer's language", async () => {
  const { answerQuestion, setProviderFetch } = await loadChat();
  const prevKey = process.env.TOKENROUTER_API_KEY;
  process.env.TOKENROUTER_API_KEY = "test-key";
  let sawSpanishPrompt = false;
  setProviderFetch(async (_input, init) => {
    const body = String(init?.body || "");
    if (/Reply in Spanish/.test(body)) sawSpanishPrompt = true;
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                unknown: false,
                answer:
                  "Si, enviamos a Canada. El envio cuesta £12 y tarda entre 7 y 10 dias laborables.",
                citations: [
                  {
                    page_id: demoPages[1].id,
                    quote: "Delivery to Canada costs £12 and usually takes 7 to 10 working days.",
                  },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
  try {
    const reply = await answerQuestion(
      { ...demoShop, id: "tone-es-shop" },
      demoPages,
      "¿Hacen envíos a Canadá?",
    );
    assert.equal(sawSpanishPrompt, true);
    assert.equal(reply.unknown, false);
    assert.match(reply.content, /Canada/i);
    assert.match(reply.content, /£12/);
    assert.ok(reply.sources.length >= 1);
    assert.equal(EMOJI_RE.test(reply.content), false);

    // An English sentence containing a loanword with an accent ("café") must NOT trigger Spanish.
    sawSpanishPrompt = false;
    await answerQuestion(
      { ...demoShop, id: "tone-cafe-en-shop" },
      demoPages,
      "Can I bring my dog to the café?",
    );
    assert.equal(sawSpanishPrompt, false);
  } finally {
    setProviderFetch(null);
    if (prevKey === undefined) delete process.env.TOKENROUTER_API_KEY;
    else process.env.TOKENROUTER_API_KEY = prevKey;
  }
});

test("stripEmojis removes all emojis while preserving punctuation and currency symbols", () => {
  assert.equal(
    stripEmojis("Yes! 🎉 Shipping is £12 to Canada 🇨🇦 — free over €50 ✨."),
    "Yes! Shipping is £12 to Canada — free over €50.",
  );
  assert.equal(EMOJI_RE.test(stripEmojis("Hello 👋😊🔥")), false);
});
