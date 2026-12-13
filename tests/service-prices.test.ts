import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const text =
  "Prices. Women's cut and blow dry £45 (60 mins). Men's cut £25 (30 mins). Men's cut and beard trim £32 (45 mins). Full head colour from £70 (2 hours). Balayage from £120 (3 hours). Gel nails £30 (45 mins). Children's cut (under 12) £15.";
const pages = [
  { id: "p", shop_id: "s", url: "https://bloom.example/prices", title: "Price list", fetched_at: "", text },
  { id: "a", shop_id: "s", url: "https://bloom.example/about", title: "About", fetched_at: "", text: "A friendly salon in Leeds." },
];

async function ask(q: string, catalog: unknown[] = []) {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const shop = { ...demoShop, id: "s", slug: "s", name: "Bloom Salon", catalog, starter_questions: [] };
  return answerQuestion(shop as never, pages as never, q, { searchOnly: true });
}

test("a price question gets just that service's line", async () => {
  assert.equal((await ask("How much is a men's cut?")).content, "Men's cut £25 (30 mins).");
  assert.equal((await ask("What does a kids haircut cost?")).content, "Children's cut (under 12) £15.");
  assert.equal((await ask("How much are gel nails?")).content, "Gel nails £30 (45 mins).");
});

test("a duration question gets the line with the time", async () => {
  assert.equal((await ask("How long does balayage take?")).content, "Balayage from £120 (3 hours).");
});

test("asking for prices in general gets the whole list", async () => {
  const a = (await ask("What are your prices?")).content;
  assert.match(a, /^From the price list: /);
  for (const s of ["Women's cut", "Balayage", "Children's cut"]) assert.ok(a.includes(s), s);
});

test("a service the list doesn't name is never answered with a near one", async () => {
  const { servicePriceAnswer } = await import("../src/lib/service-prices");
  assert.equal(servicePriceAnswer("How much is eyebrow threading?", pages as never), null);
  assert.equal(servicePriceAnswer("How much is a perm?", pages as never), null);
});

test("shops that sell products keep their product-list prices", async () => {
  const product = { id: "x", kind: "product", title: "Shampoo", url: "https://bloom.example/products/shampoo", image: null, price: "£12", price_raw: "12", variant: null, description: null, fetched_at: "" };
  const a = await ask("How much is a men's cut?", [product]);
  assert.notEqual(a.content, "Men's cut £25 (30 mins).");
});
