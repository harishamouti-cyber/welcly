import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const page = (shopId: string, url: string, title: string, text: string) => ({
  id: randomUUID(), shop_id: shopId, url, title, text, fetched_at: new Date().toISOString(),
});

test("the chat widget starts even when the browser blocks site storage", async () => {
  const route = await import("node:fs").then((fs) => fs.readFileSync("src/app/embed.js/route.ts", "utf8"));
  // Storage is reached inside try/catch, never read bare at the top of the script.
  assert.ok(!/[,\s]SS=sessionStorage[,;]/.test(route) && !/[,\s]LS=localStorage[,;]/.test(route));
  assert.match(route, /g=k=>\{try\{return W\[k\]\}catch\{\}\},SS=g\('sessionStorage'\),LS=g\('localStorage'\)/);
});

test("a changed page is searched only in its new version after a partial re-read", async () => {
  const { createChatbot, getChunks, replacePages } = await import("../src/lib/store");
  const { indexPages } = await import("../src/lib/crawl/index-pages");
  const { demoShop } = await import("../src/lib/demo");
  const id = randomUUID();
  const shop = { ...demoShop, id, slug: `chunks-${id.slice(0, 8)}`, site_url: "https://chunks.test", owner_id: null, claim_hash: null };
  const shipping = page(id, "https://chunks.test/shipping", "Shipping", "Delivery is free on orders over $50 to anywhere in the country.");
  const about = page(id, "https://chunks.test/about", "About", "We are a family bakery in Leeds that bakes sourdough every day.");
  await createChatbot(shop as never, [shipping, about]);
  await indexPages(id, [shipping, about], "replace");
  // The shipping page changes; only it is re-indexed ("append").
  const shipping2 = { ...shipping, text: "Delivery is free on orders over $75 to anywhere in the country." };
  await replacePages(id, "https://chunks.test", [shipping2, about]);
  await indexPages(id, [shipping2], "append");
  const text = (await getChunks(id)).map((c) => c.content).join(" | ");
  assert.match(text, /\$75/);
  assert.doesNotMatch(text, /\$50/, "the old version is gone");
  assert.match(text, /family bakery/, "the unchanged page is still searchable");
});

test("a chat can't undo a setting the owner saved a moment ago", async () => {
  const { createChatbot, getShop, updateShop } = await import("../src/lib/store");
  const { markSetup } = await import("../src/lib/setup");
  const { demoShop } = await import("../src/lib/demo");
  const id = randomUUID();
  const slug = `setup-${id.slice(0, 8)}`;
  await createChatbot({ ...demoShop, id, slug, site_url: "https://setup.test", owner_id: null, claim_hash: null } as never, [page(id, "https://setup.test/", "Home", "Welcome to the shop, we sell bread and cakes.")]);
  const stale = (await getShop(slug))!; // what a cached chat request holds
  await updateShop(id, { setup: { ...(stale.setup || {}), leave_offer_code: "SAVE10" } }); // owner saves
  await markSetup(stale, { limit_notified_period: "2026-12" }); // chat writes with its old copy
  const now = (await getShop(slug))!.setup!;
  assert.equal(now.leave_offer_code, "SAVE10");
  assert.equal(now.limit_notified_period, "2026-12");
});

test("clearing the cache also clears the Redis copy, and shop rows never go to Redis", async () => {
  const { invalidateSharedCache, resetRateLimitStateForTest, sharedCache } = await import("../src/lib/rate-limit");
  resetRateLimitStateForTest();
  const upstash = { url: "https://redis.test", token: "t" };
  const sent: string[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    sent.push(`${url} ${init?.body || ""}`);
    return { ok: true, json: async () => ({ result: null }) };
  }) as never;
  await sharedCache("embed:shop-a", 30, async () => ({ ok: 1 }), { fetcher, upstash });
  await sharedCache("chat-shop:shop-a", 30, async () => ({ webhook_secret: "s3cret" }), { fetcher, upstash });
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(sent.some((s) => s.includes("welcly:cache:embed:shop-a")), "public data may be shared");
  assert.ok(!sent.some((s) => s.includes("chat-shop") || s.includes("s3cret")), "shop rows stay in memory");
  sent.length = 0;
  invalidateSharedCache("embed:shop-a", { fetcher, upstash });
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(sent.some((s) => s.includes('"DEL","welcly:cache:embed:shop-a"')));
});
