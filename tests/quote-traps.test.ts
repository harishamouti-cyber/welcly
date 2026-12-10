import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

// Real cases from live shops: with no model to read the passages, a word match alone was quoted.
const shop = { name: "Roastery", catalog: [] };
const m = (content: string, title = "About", url = "https://shop.example/about") => ({ content, title, url });

test("'do you sell X?' is not answered by a sentence that only mentions X", async () => {
  const { availabilityUnsupported } = await import("../src/lib/answers");
  assert.equal(availabilityUnsupported("Do you sell wine?", shop, [m('The word "coffee" comes from qahwah, a type of wine.')]), true);
  assert.equal(availabilityUnsupported("Do you sell phones?", shop, [m("Laura takes the lead with phone calls and emails.")]), true);
  assert.equal(availabilityUnsupported("Do you sell tea?", shop, [m("We have seen coffee lovers switch from tea.")]), true);
  assert.equal(
    availabilityUnsupported("Do you sell gift cards?", shop, [m("Shipping is free over $75 (excludes gift cards).")]),
    true,
  );
});

test("'do you sell X?' still answers when the shop says it has X", async () => {
  const { availabilityUnsupported } = await import("../src/lib/answers");
  assert.equal(availabilityUnsupported("Do you offer wholesale?", shop, [m("We offer all of our pottery at a discounted rate for wholesale orders.")]), false);
  assert.equal(availabilityUnsupported("Do you have hot yoga?", shop, [m("Hot yoga runs on Wednesday at 6:30pm.")]), false);
  assert.equal(
    availabilityUnsupported("Do you make gluten free cakes?", shop, [m("We can make gluten-free sponges.", "Custom cakes")]),
    false,
  );
  assert.equal(
    availabilityUnsupported("Do you sell mugs?", { name: "Roastery", catalog: [{ title: "Members Only Mug" }] as never }, []),
    false,
  );
  assert.equal(availabilityUnsupported("Do you have parking available?", shop, [m("Q: Do you have parking?\nA: Yes, 10 spaces.")]), false);
  // Not a yes/no availability question: left to the normal answer.
  assert.equal(availabilityUnsupported("What is your return policy?", shop, [m("Returns within 30 days.")]), false);
});

test("a product tagged with a word is not a yes to 'do you offer <that word>?'", async () => {
  const { answerCatalogQuery } = await import("../src/lib/catalog");
  const catalog = [
    { id: "1", kind: "product", title: "Dead Man Walking Socks", url: "https://shop.example/socks", price: "$12.99", description: "Free gift wrapping on every pair." },
  ];
  assert.equal(answerCatalogQuery("Do you offer gift wrapping?", catalog as never), null);
});

test("a Wix paragraph styled as a long heading is read, not dropped", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const notice =
    "Hello friends! I am working part-time so orders and emails will take a bit longer than usual. All prints that are out of stock will be coming back, just sign up on the product page to be told first.";
  const page = extractPage(`<html><body><main><h2>${notice}</h2></main></body></html>`, "https://shop.example/contact");
  assert.ok(page.text.includes("working part-time"));
});
