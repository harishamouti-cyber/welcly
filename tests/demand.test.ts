import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const item = (title: string, variant: string | null = null) => ({
  id: title,
  kind: "product" as const,
  title,
  url: `https://shop.example/products/${title.toLowerCase().replace(/\s+/g, "-")}`,
  image: null,
  price: "£20",
  price_raw: "20",
  variant,
  description: "Pairs well with wine and gift cards.",
  fetched_at: "",
});
const catalog = [item("Linen Tea Towel", "Sage, Oat"), item("Botanical Print"), item("Canvas Tote Bag"), item("Hand-printed Apron")];

test("picks out the thing a shopper asked for", async () => {
  const { wantedThing } = await import("../src/lib/demand");
  assert.equal(wantedThing("Do you sell gift cards?"), "gift cards");
  assert.equal(wantedThing("hi, do you have any candles"), "candles");
  assert.equal(wantedThing("I'm looking for a linen tablecloth for a wedding"), "linen tablecloth");
  assert.equal(wantedThing("Where can I buy your notebooks?"), "notebooks");
  assert.equal(wantedThing("have you got cushion covers in blue?"), "cushion covers");
});

test("questions about how the shop works are not demand", async () => {
  const { wantedThing } = await import("../src/lib/demand");
  for (const q of [
    "Do you do free shipping?",
    "Do you have a phone number?",
    "Do you offer international delivery?",
    "Do you have it in blue?",
    "I want to know about sizes",
    "I need help with my order",
    "Are you open on Sunday?",
    "Do you have a shop in London?",
    "Do you do discounts for students?",
    "What is your returns policy?",
  ])
    assert.equal(wantedThing(q), null, q);
});

test("only things missing from the product list are reported, most asked first", async () => {
  const { demandNotStocked } = await import("../src/lib/demand");
  const rows = [
    { content: "Do you sell gift cards?", conversation_id: "a" },
    { content: "do you have gift card", conversation_id: "b" },
    { content: "Do you sell gift cards?", conversation_id: "b" }, // same chat counts once
    { content: "Do you have candles?", conversation_id: "c" },
    { content: "Do you have tea towels?", conversation_id: "d" }, // in the list
    { content: "Do you sell aprons?", conversation_id: "e" }, // in the list
    { content: "Do you do free shipping?", conversation_id: "f" },
  ];
  assert.deepEqual(demandNotStocked(rows, catalog), [
    { thing: "gift cards", count: 2 },
    { thing: "candles", count: 1 },
  ]);
});

test("a product's description does not count as stocking it", async () => {
  const { inCatalog } = await import("../src/lib/demand");
  assert.equal(inCatalog("wine", catalog), false);
  assert.equal(inCatalog("sage tea towel", catalog), true);
});

test("no report when the product list is too thin to judge", async () => {
  const { demandNotStocked } = await import("../src/lib/demand");
  assert.deepEqual(demandNotStocked([{ content: "Do you sell candles?" }], catalog.slice(0, 2)), []);
});

test("the same question with a different word ending is one question", async () => {
  const { questionSimilarity } = await import("../src/lib/owner-answers");
  const { groupQuestions } = await import("../src/lib/group-questions");
  assert.equal(questionSimilarity("Do you do gift wrap?", "do you do gift wrapping").same, true);
  assert.equal(questionSimilarity("Do you bake to order?", "Are cakes baked to order?").score > 0.3, true);
  const groups = groupQuestions([
    { id: "1", content: "Do you do gift wrap?", created_at: "1" },
    { id: "2", content: "do you do gift wrapping", created_at: "2" },
    { id: "3", content: "Do you ship to Ireland?", created_at: "3" },
  ]);
  assert.deepEqual(groups.map((g) => g.count), [2, 1]);
});
