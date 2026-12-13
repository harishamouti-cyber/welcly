import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const dec = (d: number) => new Date(Date.UTC(2026, 11, d, 12));
const site = "Delivery. UK orders ship in 2 working days. Christmas: order by 18th December for delivery in time for Christmas. Merry Christmas from us all!";

test("the site's own Christmas last order date, until it passes", async () => {
  const { christmasCutoff } = await import("../src/lib/holiday");
  assert.deepEqual(christmasCutoff([site], dec(14)), {
    sentence: "Christmas: order by 18th December for delivery in time for Christmas.",
    date: "18 December",
    passed: false,
  });
  assert.ok(christmasCutoff([site], dec(18)), "still on the day itself");
  assert.equal(christmasCutoff([site], dec(19)), null);
  assert.ok(christmasCutoff(["Last posting date for Xmas is Dec 20th."], dec(14)));
});

test("nothing when the site doesn't give a Christmas date", async () => {
  const { christmasCutoff } = await import("../src/lib/holiday");
  assert.equal(christmasCutoff(["Merry Christmas! We ship in 2 days."], dec(14)), null);
  assert.equal(christmasCutoff(["Order by 18 December."], dec(14)), null); // not about Christmas
  assert.equal(christmasCutoff(["Our Christmas range launches 1 November."], dec(14)), null); // no cut-off words
});

test("only offered from November to Christmas Eve", async () => {
  const { inChristmasSeason } = await import("../src/lib/holiday");
  assert.equal(inChristmasSeason(new Date(Date.UTC(2026, 9, 31))), false);
  assert.equal(inChristmasSeason(new Date(Date.UTC(2026, 10, 1))), true);
  assert.equal(inChristmasSeason(dec(24)), true);
  assert.equal(inChristmasSeason(dec(25)), false);
});

test("the suggested question is answered from that sentence", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const { CUTOFF_QUESTION } = await import("../src/lib/holiday");
  const shop = { ...demoShop, id: "lili", slug: "lili", name: "Lili Studio", catalog: [], starter_questions: [] };
  const pages = [
    { id: "d", shop_id: "lili", url: "https://lili.example/delivery", title: "Delivery", fetched_at: "", text: site },
    { id: "a", shop_id: "lili", url: "https://lili.example/about", title: "About", fetched_at: "", text: "Hand-printed tea towels." },
  ];
  const a = await answerQuestion(shop as never, pages as never, CUTOFF_QUESTION, { searchOnly: true });
  assert.match(a.content, /18th December/, a.content);
});

test("questions about ordering for Christmas quote the shop's own date", async () => {
  const { isChristmasOrderQuestion } = await import("../src/lib/holiday");
  assert.equal(isChristmasOrderQuestion("Will it arrive in time for Christmas?"), true);
  assert.equal(isChristmasOrderQuestion("When is the last day to order for xmas?"), true);
  assert.equal(isChristmasOrderQuestion("Do you sell Christmas cards?"), false);
});
