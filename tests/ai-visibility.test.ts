import assert from "node:assert/strict";
import { test } from "node:test";
import { blockedBots, llmsTxt, productFeed, visibilityChecks } from "../src/lib/ai-visibility";
import type { CatalogItem, SourcePage } from "../src/lib/types";

const item = (over: Partial<CatalogItem> = {}): CatalogItem => ({
  id: "p1", kind: "product", title: "Linen Shirt", url: "https://s.test/products/linen", image: "https://s.test/a.jpg",
  price: "£40", price_raw: "40", variant: null, description: "Soft linen.", fetched_at: "", available: true, ...over,
});
const page = (url: string, title: string): SourcePage => ({ id: url, shop_id: "s", url, title, text: `${title} text`, fetched_at: "" });

test("robots.txt: full blocks only, specific groups win over *", () => {
  assert.deepEqual(blockedBots("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /cart"), ["GPTBot"]);
  assert.equal(blockedBots("User-agent: *\nDisallow: /").length, 6);
  assert.deepEqual(blockedBots("User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /").includes("OAI-SearchBot"), false);
  assert.deepEqual(blockedBots("User-agent: *\nDisallow:"), []);
});

test("score adds up and shows what to fix", () => {
  const pages = [page("https://s.test/policies/shipping-policy", "Shipping policy"), page("https://s.test/policies/refund-policy", "Refund policy")];
  const full = visibilityChecks({ catalog: [item()], pages, robots: "User-agent: *\nDisallow: /cart", hasLlmsTxt: true });
  assert.equal(full.score, 100);
  const empty = visibilityChecks({ catalog: [], pages: [], robots: null, hasLlmsTxt: false });
  assert.equal(empty.score, 0);
  assert.ok(empty.checks.every((c) => c.fix.length > 10));
});

test("llms.txt and feed use only the shop's own data", () => {
  const txt = llmsTxt({ name: "Mae Shop", site_url: "https://s.test" }, [page("https://s.test/about", "About us")], [item(), item({ id: "p2", title: "Old Hat", available: false })]);
  assert.match(txt, /^# Mae Shop/);
  assert.match(txt, /- \[Linen Shirt\]\(https:\/\/s\.test\/products\/linen\): £40/);
  assert.match(txt, /Old Hat.*\(sold out\)/);
  const feed = productFeed({ name: "Mae Shop", site_url: "https://s.test" }, [item(), item({ id: "x", price: null })]);
  assert.equal(feed.length, 1);
  assert.deepEqual(
    { id: feed[0].item_id, availability: feed[0].availability, amount: feed[0].price_amount, seller: feed[0].seller_name },
    { id: "p1", availability: "in_stock", amount: 40, seller: "Mae Shop" },
  );
});
