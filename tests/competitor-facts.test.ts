import assert from "node:assert/strict";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "OPENROUTER_API_KEY"]) delete process.env[key];

test("comparison pages are recognised by address or title", async () => {
  const { isComparisonPage } = await import("../src/lib/answers");
  for (const u of ["https://x.com/vs/chatbase", "https://x.com/compare/tidio", "https://x.com/acme-vs-globex", "https://x.com/alternatives", "https://x.com/zendesk-alternative"])
    assert.equal(isComparisonPage(u), true, u);
  assert.equal(isComparisonPage("https://x.com/blog", "Welcly vs Intercom Fin"), true);
  for (const u of ["https://x.com/pricing", "https://x.com/vsco-filters", "https://x.com/services", "https://x.com/advs"])
    assert.equal(isComparisonPage(u), false, u);
});

test("a comparison table with long cells keeps each cell's company", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const long = "Buy more credits (auto-recharge, $40 per 1,000) or upgrade. What the agent does at zero credits is not stated on the pricing page, so check before relying on it.";
  const html = `<main><table><thead><tr><th>Area</th><th>Welcly</th><th>Chatbase</th></tr></thead><tbody>
    <tr><th scope="row">When the allowance runs out</th><td>The chatbot keeps answering with quotes from your pages (search-only mode) and still takes emails, so visitors are never left without a reply.</td><td>${long}</td></tr></tbody></table></main>`;
  const text = extractPage(html, "https://x.com/vs/chatbase").text;
  assert.match(text, /; Chatbase Buy more credits \(auto-recharge, \$40 per 1,000\)/);
  assert.match(text, /Welcly The chatbot keeps answering/);
});

test("prices split across tags are joined and kept with their plan", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const html = `<main><div class="plans">
    <article><h3>Pro</h3><p><span>$</span><span>24</span></p><p>A month</p><p>3 chatbots</p></article>
    <article><h3>Growth</h3><p><span>$</span><span>79</span></p><p>A month, for busy stores</p></article>
  </div></main>`;
  const text = extractPage(html, "https://x.com/pricing").text;
  assert.match(text, /Pro \$24 A month 3 chatbots/);
  assert.match(text, /Growth \$79 A month, for busy stores/);
});

test("for a question about the shop, its own pages rank above comparison pages", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const shop = { id: "cf", slug: "cf", name: "Acme", site_url: "https://acme.example", greeting: "Hi", unknown_reply: "I don't know.", brand_color: "#2D5BFF", visits_enabled: false, catalog: [] } as never;
  const pages = [
    { id: "vs", shop_id: "cf", url: "https://acme.example/vs/rival", title: "Acme vs Rival", text: "Delivery price: Acme Standard delivery costs £4.; Rival Delivery costs £9.", fetched_at: "" },
    { id: "ship", shop_id: "cf", url: "https://acme.example/shipping", title: "Shipping", text: "Delivery price: standard delivery costs £4 and takes 2 days.", fetched_at: "" },
  ];
  const own = await answerQuestion(shop, pages as never, "What is the delivery price?", { searchOnly: true });
  assert.match(own.sources?.[0]?.url || "", /\/shipping/);
  const compare = await answerQuestion(shop, pages as never, "Is your delivery cheaper than Rival?", { searchOnly: true });
  assert.match(compare.sources?.[0]?.url || "", /\/vs\/rival/);
});
