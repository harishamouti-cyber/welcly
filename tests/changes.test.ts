import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

type SourcePage = import("../src/lib/types").SourcePage;
type CatalogItem = import("../src/lib/types").CatalogItem;

const page = (url: string, title: string, text: string): SourcePage => ({ id: randomUUID(), shop_id: "s", url, title, text, fetched_at: "" });
const item = (id: string, title: string, price: string) => ({ id, title, price, kind: "product", url: `https://s.test/${id}` }) as CatalogItem;

test("a re-read reports changed prices, updated, new and removed pages", async () => {
  const { changeSummary, diffSite } = await import("../src/lib/changes");
  const before = {
    pages: [page("https://s.test/a", "Shipping", "We ship in 3 days."), page("https://s.test/b", "Old offer", "20% off."), page("welcly://knowledge/1", "faq.pdf", "x")],
    catalog: [item("1", "Hand grinder", "£35"), item("2", "Mug", "£14")],
  };
  const after = {
    pages: [page("https://s.test/a", "Shipping", "We ship in  2 days."), page("https://s.test/c", "Wholesale", "Bulk.")],
    catalog: [item("1", "Hand grinder", "£39"), item("2", "Mug", "£14")],
  };
  const d = diffSite(before, { ...after, finished: true });
  assert.deepEqual(d.prices, [{ title: "Hand grinder", from: "£35", to: "£39" }]);
  assert.deepEqual(d.updated, ["Shipping"]);
  assert.deepEqual(d.added, ["Wholesale"]);
  assert.deepEqual(d.removed, ["Old offer"]);
  assert.equal(
    changeSummary(d),
    "1 price changed (Hand grinder £35 → £39), 1 page updated (Shipping), 1 new page (Wholesale), 1 page gone (Old offer). Your chatbot already uses the new version.",
  );
  // A read that hasn't finished never reports pages as gone.
  assert.deepEqual(diffSite(before, { ...after, finished: false }).removed, []);
  assert.equal(changeSummary(diffSite(before, { pages: before.pages, catalog: before.catalog, finished: true })), null);
});

test("re-reading the website keeps the owner's uploads and Q&A", async () => {
  const { createChatbot, getPages, getChunks, replacePages } = await import("../src/lib/store");
  const { addKnowledgeDoc } = await import("../src/lib/feature-store");
  const { demoShop } = await import("../src/lib/demo");
  const id = randomUUID();
  const shop = { ...demoShop, id, slug: `keep-${id.slice(0, 8)}`, site_url: "https://keep.test", owner_id: null, claim_hash: null };
  await createChatbot(shop as never, [{ ...page("https://keep.test/", "Home", "Welcome to the shop, we sell bread."), shop_id: id }]);
  await addKnowledgeDoc({ shopId: id, kind: "qa", title: "Do you sell decaf?", content: "Yes, every Thursday." });
  await replacePages(id, "https://keep.test", [{ ...page("https://keep.test/", "Home", "Welcome back, we sell rye bread now."), shop_id: id }]);
  const pages = await getPages(id);
  assert.ok(pages.some((p) => p.url.startsWith("welcly://") && /decaf/.test(p.text)), "the Q&A page survives");
  assert.ok(pages.some((p) => /rye bread/.test(p.text)), "the website page is replaced");
  assert.ok(!pages.some((p) => /we sell bread\./.test(p.text)), "the old website text is gone");
  assert.ok((await getChunks(id)).some((c) => c.url.startsWith("welcly://")), "the Q&A stays searchable");
});
