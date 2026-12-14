import { test } from "node:test";
import assert from "node:assert/strict";
import type { OneThingInput } from "../src/lib/one-thing";

const base: OneThingInput = {
  slug: "lili",
  bot: "Mae",
  limitReached: false,
  conflicts: [],
  lostAnswers: 0,
  missed: [],
  productGaps: [],
  faqToAdd: 0,
  notStocked: [],
};
const price = {
  topic: "Price of Linen Apron",
  values: [
    { value: "£38", page: "Your product list", url: "https://lili.example/products/linen-apron" },
    { value: "£42", page: "Linen Apron", url: "https://lili.example/products/linen-apron" },
  ],
};
const returns = {
  topic: "Return window",
  values: [
    { value: "14 days", page: "Delivery", url: "https://lili.example/delivery" },
    { value: "30 days", page: "FAQ", url: "https://lili.example/faq" },
  ],
};

test("one thing, chosen by what costs the shop most", async () => {
  const { oneThing } = await import("../src/lib/one-thing");
  const everything: OneThingInput = {
    ...base,
    conflicts: [returns, price],
    lostAnswers: 2,
    missed: [{ text: "Do you do gift wrap?", count: 5 }],
    productGaps: [{ question: "Does it have pockets?", product: "Linen Apron", asked: 3 }],
    faqToAdd: 4,
    notStocked: [{ thing: "gift cards", count: 6 }],
  };
  assert.equal(oneThing({ ...everything, limitReached: true })!.kind, "Chatbot stopped");
  const wrongPrice = oneThing(everything)!;
  assert.equal(wrongPrice.kind, "Wrong price");
  assert.equal(wrongPrice.title, "Check the price of Linen Apron");
  assert.match(wrongPrice.why, /£38.*£42/);
  assert.equal(wrongPrice.action.external, true);
  assert.equal(oneThing({ ...everything, conflicts: [returns] })!.kind, "Pages disagree");
  assert.equal(oneThing({ ...everything, conflicts: [] })!.kind, "Answers changed");
  const missed = oneThing({ ...everything, conflicts: [], lostAnswers: 0 })!;
  assert.equal(missed.title, "Answer “Do you do gift wrap?”");
  assert.match(missed.why, /5 times/);
  assert.match(missed.action.href, /conversations\?q=Do%20you%20do%20gift%20wrap/);
});

test("a product page gap asked more often comes before a missed question", async () => {
  const { oneThing } = await import("../src/lib/one-thing");
  const t = oneThing({
    ...base,
    missed: [{ text: "Do you do gift wrap?", count: 2 }],
    productGaps: [{ question: "Does it have pockets?", product: "Linen Apron", asked: 4 }],
  })!;
  assert.equal(t.kind, "Product page gap");
  assert.equal(t.title, "Answer “Does it have pockets?” for Linen Apron");
});

test("then answers to put on the site, then demand, then single questions", async () => {
  const { oneThing } = await import("../src/lib/one-thing");
  assert.equal(oneThing({ ...base, faqToAdd: 1, missed: [{ text: "Vegan?", count: 1 }] })!.kind, "Put it on your site");
  assert.equal(oneThing({ ...base, notStocked: [{ thing: "gift cards", count: 3 }], missed: [{ text: "Vegan?", count: 1 }] })!.kind, "Demand");
  assert.equal(oneThing({ ...base, notStocked: [{ thing: "gift cards", count: 2 }], missed: [{ text: "Vegan?", count: 1 }] })!.kind, "Missed question");
  assert.equal(oneThing(base), null);
});
