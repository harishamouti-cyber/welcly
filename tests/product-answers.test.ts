import { test } from "node:test";
import assert from "node:assert/strict";
process.env.WELCLY_LOCAL_MODE = "true";
process.env.WELCLY_MODEL_OFF = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const U = "https://trailco.example/products/";
const item = (title: string, price: number, variant: string | null, description: string) => ({
  id: title, kind: "product" as const, title, url: U + title.toLowerCase().replace(/\s+/g, "-"),
  image: `https://cdn.trailco.example/${title.replace(/\s+/g, "-")}.jpg`, price: `$${price.toFixed(2)}`, price_raw: String(price),
  variant, description, fetched_at: "", available: true,
});
const catalog = [
  item("Trail Running Shoe", 129, "Black, Blue / US 7, US 8, US 9, US 10, US 11", "Best seller. Lightweight trail runner, 280g, 6mm drop, waterproof membrane."),
  item("Merino Running Tee", 45, "Black, Sage / S, M, L, XL", "100% merino wool, odour resistant. Best seller."),
  item("Running Socks 3-Pack", 18, "One size", "Cushioned cotton blend socks."),
  item("Insulated Water Bottle", 24, "Black, Orange", "750ml, keeps drinks cold for 24 hours. Stainless steel."),
  item("Headlamp 400", 39, null, "400 lumens, 30 hour battery life, USB-C rechargeable, IPX4 waterproof."),
  item("Hydration Vest 8L", 89, "S/M, L/XL", "8 litre vest with two 500ml soft flasks included."),
  item("Running Cap", 22, "Black, White", "Quick-dry, reflective details."),
  item("Trail Gaiters", 28, null, "Keep stones and grit out of your shoes."),
  item("Rain Jacket", 149, "Black, Red / S, M, L", "Fully waterproof 20,000mm, weighs 190g, packs into its pocket."),
  item("Energy Gel Box", 30, "Lemon, Berry", "Box of 12 gels, 25g carbs each, vegan."),
  item("Compression Calf Sleeves", 35, "S, M, L", "Graduated compression for recovery."),
  item("Gift Card", 50, "$25, $50, $100", "Digital gift card, sent by email."),
];
const pages = [
  { id: "home", shop_id: "t", url: "https://trailco.example/", title: "TrailCo", fetched_at: "", text: "TrailCo sells trail running gear. Free US shipping on orders over $75. Our best sellers are the Trail Running Shoe and the Merino Running Tee." },
  { id: "ship", shop_id: "t", url: "https://trailco.example/pages/shipping", title: "Shipping & returns", fetched_at: "", text: "US orders ship in 1 to 2 business days. Free returns within 30 days on unworn items." },
  ...catalog.map((c, i) => ({ id: `p${i}`, shop_id: "t", url: c.url, title: `${c.title} | TrailCo`, fetched_at: "", text: `Product: ${c.title}, ${c.price}\n${c.description}${c.variant ? ` Options: ${c.variant}.` : ""}` })),
];
async function ask(q: string) {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const shop = { ...demoShop, id: "trailco", slug: "trailco", name: "TrailCo", site_url: "https://trailco.example", catalog, starter_questions: [] };
  const a = await answerQuestion(shop as never, pages as never, q);
  return { text: a.content, unknown: a.unknown, cards: (a.cards || []).map((c) => c.title) };
}

test("price questions list real products in that price range", async () => {
  assert.deepEqual((await ask("What do you have under $20?")).cards, ["Running Socks 3-Pack"]);
  const range = await ask("Gifts between $20 and $40?");
  assert.ok(range.cards.length >= 2);
  for (const t of range.cards) {
    const p = Number(catalog.find((c) => c.title === t)!.price_raw);
    assert.ok(p >= 20 && p <= 40, `${t} $${p}`);
  }
  assert.match((await ask("What's your cheapest item?")).text, /^The cheapest is Running Socks 3-Pack/);
});

test("best sellers are only the products the shop calls best sellers", async () => {
  for (const q of ["What are your best sellers?", "What's most popular?"]) {
    const a = await ask(q);
    assert.deepEqual(a.cards, ["Trail Running Shoe", "Merino Running Tee"], q);
    assert.doesNotMatch(a.text, /Socks/);
  }
});

test("with no best sellers named, nothing is called popular", async () => {
  const { bestSellerAnswer } = await import("../src/lib/product-answers");
  const plain = catalog.map((c) => ({ ...c, description: c.description!.replace(/Best seller\.?\s*/gi, "") }));
  const a = bestSellerAnswer("What are your best sellers?", plain, [])!;
  assert.match(a.content, /doesn't say which items sell best/);
  assert.doesNotMatch(a.content, /popular|best sellers are/i);
});

test("sizes and colours come from the product's own options", async () => {
  assert.equal((await ask("What sizes does the trail shoe come in?")).text, "The Trail Running Shoe comes in sizes US 7, US 8, US 9, US 10 and US 11, in Black and Blue.");
  assert.equal((await ask("Does the trail shoe come in blue?")).text, "Yes, the Trail Running Shoe comes in Blue.");
  assert.equal((await ask("Do you have the merino tee in XL?")).text, "Yes, the Merino Running Tee comes in XL.");
  assert.match((await ask("Does the rain jacket come in green?")).text, /comes in Black and Red\. I can't see green/);
});

test("specs are quoted from the product page", async () => {
  assert.match((await ask("What's the battery life of the headlamp?")).text, /30 hour battery life/);
  assert.match((await ask("How heavy is the rain jacket?")).text, /weighs 190g/);
  assert.match((await ask("Is the energy gel vegan?")).text, /vegan/);
});

test("with no model, a need finds the products that fit it", async () => {
  const a = await ask("Recommend something for running in the rain");
  assert.equal(a.cards[0], "Rain Jacket");
});

test("a product the shop doesn't list gets a plain, friendly answer", async () => {
  const a = await ask("Do you sell sunglasses?");
  assert.equal(a.unknown, true);
  assert.match(a.text, /^We don't list sunglasses\. We have things like .+\. Want me to ask the team about sunglasses for you\?$/);
});

test("a shop still on the old 'not sure' reply gets the friendlier one; an owner's own reply stays", async () => {
  const { friendlyUnknown, OLD_UNKNOWN_REPLY, UNKNOWN_REPLY } = await import("../src/lib/answers");
  assert.equal(friendlyUnknown(OLD_UNKNOWN_REPLY), UNKNOWN_REPLY);
  assert.equal(friendlyUnknown("Ask Sam at the till!"), "Ask Sam at the till!");
});

test("a 'no' the cited page never says is blocked; a 'no' it does say is kept", async () => {
  const { unsupportedDenial } = await import("../src/lib/answer-stream");
  assert.equal(unsupportedDenial("We're closed on Sundays.", ["Open Monday to Saturday, 9am to 5:30pm."]), true);
  assert.equal(unsupportedDenial("No, it doesn't contain nuts.", ["Ingredients: rosehip oil, vitamin E."]), true);
  assert.equal(unsupportedDenial("Sorry, we don't ship to Australia.", ["We ship to the UK and Canada only."]), false);
  assert.equal(unsupportedDenial("No, we don't take cash.", ["We take card and Apple Pay, but not cash."]), false);
  assert.equal(unsupportedDenial("Oat milk costs nothing extra.", ["Oat milk is free."]), false);
  assert.equal(unsupportedDenial("I can't see Sunday hours, but we open 9am Monday.", ["Open Monday 9am."]), false);
});
