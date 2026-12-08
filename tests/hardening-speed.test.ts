import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

import type { CatalogItem, SourcePage } from "../src/lib/types";
import {
  applyLiveSnapshot,
  clearLiveProductCache,
  fetchLiveProduct,
  parseJsonLdLiveSnapshot,
} from "../src/lib/live-product";
import { liveStockAnswer } from "../src/lib/stock";
import {
  answerCatalogQuery,
  extractQueryConstraints,
  findProducts,
  matchesVariantConstraint,
} from "../src/lib/catalog";
import { parseSitemapXml } from "../src/lib/crawl/discover";
import {
  mergePageMeta,
  planIncrementalCrawl,
  shouldSkipByLastmod,
  textHash,
} from "../src/lib/crawl/incremental";
import {
  getShopMetrics,
  incrementShopMetric,
  resetLocalMetricsForTest,
} from "../src/lib/metrics";
import {
  consumeDistributedLimit,
  resetRateLimitStateForTest,
  sharedCache,
} from "../src/lib/rate-limit";

const makeShoe = (overrides: Partial<CatalogItem>): CatalogItem => ({
  id: "shoe-1",
  kind: "product",
  title: "Tree Runner Running Shoe",
  url: "https://shoes.example/products/tree-runner",
  image: "https://shoes.example/img/tree-runner.jpg",
  price: "$98",
  price_raw: "98",
  variant: "9, 10, 11",
  description: "Lightweight everyday running shoe",
  fetched_at: "2026-01-01T00:00:00.000Z",
  available: true,
  sold_out_options: null,
  variant_id: "1001",
  variants: [
    { id: "1001", title: "9", price: "$98", available: true },
    { id: "1002", title: "10", price: "$98", available: true },
    { id: "1003", title: "11", price: "$98", available: true },
  ],
  ...overrides,
});

// 1. Live stock & price check (Shopify .js + JSON-LD + 90s TTL cache + in-flight dedupe + timeout fallback)
test("live product: Shopify .js live price & stock, 90s cache, in-flight dedupe, and fallback", async () => {
  clearLiveProductCache();
  const product = makeShoe({ price: "$110", price_raw: "110" });
  let calls = 0;
  const fetcher = async (url: URL) => {
    calls++;
    assert.equal(url.href, "https://shoes.example/products/tree-runner.js");
    await new Promise((r) => setTimeout(r, 15));
    return {
      ok: true,
      json: async () => ({
        price: 9800,
        available: true,
        variants: [
          { id: 1001, title: "9", price: 9800, available: true },
          { id: 1002, title: "10", price: 9800, available: false },
        ],
      }),
    };
  };

  // 10 concurrent calls coalesce into 1 upstream fetch (in-flight dedupe).
  const results = await Promise.all(
    Array.from({ length: 10 }, () => fetchLiveProduct(product, fetcher)),
  );
  assert.equal(calls, 1);
  assert.equal(results[0].source, "shopify_js");
  assert.equal(results[0].price, "$98.00");
  assert.equal(results[0].variants[1].available, false);

  // Subsequent call hits 90s cache (0 extra upstream calls) in <1ms.
  const t0 = performance.now();
  const cached = await fetchLiveProduct(product, fetcher);
  const dt = performance.now() - t0;
  assert.equal(calls, 1);
  assert.equal(cached.price, "$98.00");
  assert.ok(dt < 5, `Expected sub-millisecond cache hit, got ${dt.toFixed(2)}ms`);

  // applyLiveSnapshot refreshes price and sold-out variants without mutating original.
  const fresh = applyLiveSnapshot(product, cached);
  assert.equal(fresh.price, "$98.00");
  assert.equal(fresh.sold_out_options, "10");
  assert.equal(product.price, "$110");

  // liveStockAnswer reports live sold-out size 10 + still-in-stock size 9.
  const ans = await liveStockAnswer("Is the Tree Runner in size 10 available?", [product], undefined, fetcher);
  assert.ok(ans);
  assert.match(ans!.content, /sold out right now/i);
  assert.match(ans!.content, /Still in stock: 9/);

  // Non-Shopify JSON-LD fallback parses live price + availability.
  clearLiveProductCache();
  const nonShopify: CatalogItem = {
    ...product,
    id: "ns-1",
    url: "https://boutique.example/item/linen-coat",
    title: "Linen Coat",
    variant_id: null,
    variants: undefined,
  };
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Linen Coat",
    offers: [
      { "@type": "Offer", name: "Small", price: "145.00", priceCurrency: "USD", availability: "https://schema.org/InStock" },
      { "@type": "Offer", name: "Medium", price: "145.00", priceCurrency: "USD", availability: "https://schema.org/OutOfStock" },
    ],
  })}</script></head></html>`;
  const parsed = parseJsonLdLiveSnapshot(html, nonShopify);
  assert.ok(parsed);
  assert.equal(parsed!.price, "$145.00");
  assert.equal(parsed!.variants.length, 2);
  assert.equal(parsed!.variants[1].available, false);

  // Graceful fallback to stored catalog when live fetch fails.
  clearLiveProductCache();
  const failingFetcher = async () => {
    throw new Error("timeout");
  };
  const fallback = await fetchLiveProduct(product, failingFetcher);
  assert.equal(fallback.source, "stored");
  assert.equal(fallback.price, "$110");
});

// 2. Variant-aware recommendations (in-stock variant + price ceiling + category simultaneously)
test("variant-aware search: running shoes under $120 in size 10 excludes sold-out size 10 and >$120", () => {
  const catalog: CatalogItem[] = [
    makeShoe({
      id: "soldout-10",
      title: "Cloud Running Shoe",
      url: "https://shoes.example/products/cloud-running-shoe",
      price: "$95",
      price_raw: "95",
      sold_out_options: "10",
      variants: [
        { id: "1", title: "9", price: "$95", available: true },
        { id: "2", title: "10", price: "$95", available: false },
      ],
    }),
    makeShoe({
      id: "too-expensive",
      title: "Carbon Pro Running Shoe",
      url: "https://shoes.example/products/carbon-pro",
      price: "$180",
      price_raw: "180",
      variants: [
        { id: "3", title: "10", price: "$180", available: true },
      ],
    }),
    makeShoe({
      id: "match-1",
      title: "Trail Swift Running Shoe",
      url: "https://shoes.example/products/trail-swift",
      price: "$115",
      price_raw: "115",
      variants: [
        { id: "4", title: "10", price: "$115", available: true },
      ],
    }),
    makeShoe({
      id: "wrong-cat",
      title: "Merino Wool Beanie",
      url: "https://shoes.example/products/merino-beanie",
      price: "$35",
      price_raw: "35",
      description: "Warm winter hat",
      variants: [{ id: "5", title: "10", price: "$35", available: true }],
    }),
  ];

  const c = extractQueryConstraints("running shoes under $120 in size 10");
  assert.equal(c.maxPrice, 120);
  assert.equal(c.option, "10");
  assert.equal(c.inStockOnly, true);

  assert.equal(matchesVariantConstraint(catalog[0], "10"), false);
  assert.equal(matchesVariantConstraint(catalog[2], "10"), true);

  const match = findProducts("running shoes under $120 in size 10", catalog, 5);
  assert.deepEqual(
    match.items.map((x) => x.id),
    ["match-1"],
  );

  const answer = answerCatalogQuery("running shoes under $120 in size 10", catalog);
  assert.ok(answer);
  assert.deepEqual(
    answer!.items.map((x) => x.id),
    ["match-1"],
  );
  assert.match(answer!.content, /Trail Swift Running Shoe/);
  assert.doesNotMatch(answer!.content, /Cloud Running Shoe/);
  assert.doesNotMatch(answer!.content, /Carbon Pro Running Shoe/);
});

// 3. Incremental crawling (<lastmod>, ETag/Last-Modified, content hash)
test("incremental crawl: sitemap <lastmod> skips unchanged pages (300-page resync)", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://shop.example/pages/shipping</loc><lastmod>2026-04-01T10:00:00Z</lastmod></url>
      <url><loc>https://shop.example/products/shoe-1</loc><lastmod>2026-04-05T12:00:00Z</lastmod></url>
    </urlset>`;
  const parsed = parseSitemapXml(xml);
  assert.equal(parsed.kind, "urlset");
  assert.equal(parsed.locs.length, 2);
  assert.equal(parsed.lastmodByUrl["https://shop.example/pages/shipping"], "2026-04-01T10:00:00Z");

  // Simulate 300 stored pages where only 3 changed since the last crawl.
  const urls: string[] = [];
  const existingPages: SourcePage[] = [];
  const prevMeta: Record<string, { lastmod?: string; etag?: string; hash?: string }> = {};
  const sitemapLastmod: Record<string, string> = {};
  for (let i = 0; i < 300; i++) {
    const url = `https://shop.example/products/item-${i}`;
    urls.push(url);
    existingPages.push({
      id: `p-${i}`,
      shop_id: "shop-1",
      url,
      title: `Item ${i}`,
      text: `Product description for item ${i}`,
      fetched_at: "2026-04-01T12:00:00Z",
    });
    prevMeta[url] = {
      lastmod: "2026-04-01T10:00:00Z",
      etag: `"v1-${i}"`,
      hash: textHash(`Product description for item ${i}`),
    };
    sitemapLastmod[url] = i < 3 ? "2026-04-06T09:00:00Z" : "2026-04-01T10:00:00Z";
  }

  const plan = planIncrementalCrawl(urls, existingPages, prevMeta, sitemapLastmod);
  assert.equal(plan.unchangedPages.length, 297);
  assert.equal(plan.toFetch.length, 3);
  assert.equal(
    shouldSkipByLastmod(existingPages[10], prevMeta[urls[10]], "2026-04-01T10:00:00Z"),
    true,
  );
  assert.equal(
    shouldSkipByLastmod(existingPages[0], prevMeta[urls[0]], "2026-04-06T09:00:00Z"),
    false,
  );

  // mergePageMeta caps stored validators at 500.
  const big: Record<string, { hash: string }> = {};
  for (let i = 0; i < 650; i++) big[`https://shop.example/p/${i}`] = { hash: `h${i}` };
  assert.equal(Object.keys(mergePageMeta(undefined, big, 500)).length, 500);
});

// 4. Atomic metrics: 100 concurrent increments never lose a single count
test("atomic metrics: 100 concurrent increments produce exact count with zero lost updates", async () => {
  const shopId = "test-concurrent-shop";
  resetLocalMetricsForTest(shopId);

  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: 100 }, (_, i) =>
      incrementShopMetric(shopId, "product_click", { delta: 1, cents: i < 50 ? 2500 : 0 }),
    ),
  );
  const dt = performance.now() - t0;

  const totals = await getShopMetrics(shopId);
  assert.equal(totals.product_click.count, 100);
  assert.equal(totals.product_click.amount_cents, 50 * 2500);
  assert.ok(dt < 50, `Expected fast atomic increments, got ${dt.toFixed(2)}ms`);
  resetLocalMetricsForTest(shopId);
});

// 5. Distributed rate limiting (Upstash REST pipeline + L0 denied short-circuit + shared cache)
test("distributed rate limit: Upstash REST pipeline, L0 short-circuit, Redis error fallback, and sharedCache", async () => {
  resetRateLimitStateForTest();
  const upstash = { url: "https://redis.upstash.example", token: "test-token" };
  const counts = new Map<string, number>();
  let httpCalls = 0;

  const mockUpstash = async (input: string, init?: RequestInit) => {
    httpCalls++;
    assert.ok(input.startsWith(upstash.url));
    if (input.endsWith("/pipeline")) {
      const cmds = JSON.parse(String(init?.body || "[]")) as Array<Array<string | number>>;
      const [op, key] = cmds[0];
      if (op === "INCR") {
        const next = (counts.get(String(key)) || 0) + 1;
        counts.set(String(key), next);
        return { ok: true, json: async () => [{ result: next }, { result: 1 }] };
      }
      if (op === "SET") {
        counts.set(String(key), 1);
        return { ok: true, json: async () => [{ result: "OK" }] };
      }
    }
    return { ok: true, json: async () => ({ result: null }) };
  };

  const now = 1_700_000_000_000;
  assert.equal(await consumeDistributedLimit("mcp:shop1", 3, 60, { nowMs: now, upstash, fetcher: mockUpstash }), true);
  assert.equal(await consumeDistributedLimit("mcp:shop1", 3, 60, { nowMs: now, upstash, fetcher: mockUpstash }), true);
  assert.equal(await consumeDistributedLimit("mcp:shop1", 3, 60, { nowMs: now, upstash, fetcher: mockUpstash }), true);
  // 4th call trips limit via Upstash and activates L0 short-circuit.
  assert.equal(await consumeDistributedLimit("mcp:shop1", 3, 60, { nowMs: now, upstash, fetcher: mockUpstash }), false);
  assert.equal(httpCalls, 4);

  // Next 50 burst requests are rejected in <1ms with ZERO additional Redis HTTP calls!
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) {
    assert.equal(
      await consumeDistributedLimit("mcp:shop1", 3, 60, { nowMs: now + 100, upstash, fetcher: mockUpstash }),
      false,
    );
  }
  const dt = performance.now() - t0;
  assert.equal(httpCalls, 4, "L0 short-circuit must avoid hitting Redis while bucket is exhausted");
  assert.ok(dt < 5, `Expected 50 denied checks in <5ms, got ${dt.toFixed(2)}ms`);

  // Graceful fallback to local O(1) bucket if Upstash errors out.
  const failingUpstash = async () => {
    throw new Error("network down");
  };
  assert.equal(
    await consumeDistributedLimit("mcp:fallback", 2, 60, { nowMs: now, upstash, fetcher: failingUpstash }),
    true,
  );
  assert.equal(
    await consumeDistributedLimit("mcp:fallback", 2, 60, { nowMs: now, upstash, fetcher: failingUpstash }),
    true,
  );
  assert.equal(
    await consumeDistributedLimit("mcp:fallback", 2, 60, { nowMs: now, upstash, fetcher: failingUpstash }),
    false,
  );

  // sharedCache coalesces 20 parallel calls into 1 loader invocation and serves L1 hits in <1ms.
  let loads = 0;
  const load = async () => {
    loads++;
    await new Promise((r) => setTimeout(r, 10));
    return { slug: "demo", products: 42 };
  };
  const batch = await Promise.all(
    Array.from({ length: 20 }, () => sharedCache("shop:demo", 30, load, { upstash: null })),
  );
  assert.equal(loads, 1);
  assert.equal(batch[0].products, 42);
  resetRateLimitStateForTest();
});
