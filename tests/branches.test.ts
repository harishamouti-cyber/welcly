import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const text =
  "Our shops. Soho: 12 Greek Street, London W1D 4DH. Open Monday to Saturday 8am to 6pm, Sunday 10am to 4pm. Islington: 40 Upper Street, London N1 0PN. Open every day 9am to 5pm. Brighton: 3 Bond Street, Brighton BN1 1RD. Open Tuesday to Sunday 10am to 5pm, closed Mondays.";
const pages = [
  { id: "l", shop_id: "b", url: "https://bake.example/stores", title: "Our stores", fetched_at: "", text },
  { id: "a", shop_id: "b", url: "https://bake.example/about", title: "About", fetched_at: "", text: "Sourdough baked fresh every morning." },
];

async function ask(q: string) {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const shop = { ...demoShop, id: "b", slug: "b", name: "Bake Co", catalog: [], starter_questions: [] };
  return (await answerQuestion(shop as never, pages as never, q, { searchOnly: true })).content;
}

test("a page listing several branches is read one block per branch", async () => {
  const { pageBranches } = await import("../src/lib/branches");
  const b = pageBranches(pages[0] as never);
  assert.deepEqual(b.map((x) => x.name), ["Soho", "Islington", "Brighton"]);
  assert.equal(b[1].text, "Islington: 40 Upper Street, London N1 0PN. Open every day 9am to 5pm.");
  assert.deepEqual(pageBranches(pages[1] as never), []);
});

test("a question about one branch gets only that branch's lines", async () => {
  const islington = await ask("Is the Islington shop open on Sunday?");
  assert.equal(islington, "Islington: 40 Upper Street, London N1 0PN. Open every day 9am to 5pm.");
  const brighton = await ask("Are you open on Monday in Brighton?");
  assert.match(brighton, /closed Mondays/);
  assert.doesNotMatch(brighton, /Soho|Islington/);
});

test("a general question lists every branch", async () => {
  const where = await ask("Where are your shops?");
  assert.match(where, /^There are 3 shops\./);
  for (const name of ["Soho", "Islington", "Brighton"]) assert.match(where, new RegExp(name));
});

test("a place in the address picks the branches there", async () => {
  const { branchesNamed, pageBranches } = await import("../src/lib/branches");
  const b = pageBranches(pages[0] as never);
  assert.deepEqual(branchesNamed("Do you have a shop in London?", b).map((x) => x.name), ["Soho", "Islington"]);
  assert.deepEqual(branchesNamed("What are your hours?", b), []);
});

test("a stockists page is never read as the shop's own branches", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const shop = { ...demoShop, id: "b", slug: "b", name: "Bake Co", catalog: [], starter_questions: [] };
  const stockists = [{ ...pages[0], url: "https://bake.example/stockists", title: "Stockists" }, pages[1]];
  const a = await answerQuestion(shop as never, stockists as never, "Where are your shops?", { searchOnly: true });
  assert.doesNotMatch(a.content, /There are 3 shops/);
});
