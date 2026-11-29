import test from "node:test";
import assert from "node:assert/strict";
import {
  crawlPageCap,
  parseSitemapXml,
  scoreUrl,
} from "../src/lib/crawl/discover";
import { detectJsHeavy } from "../src/lib/crawl/runner";
import {
  catalogPageTextsFromItems,
  detectCurrency,
  formatPrice,
  parseShopifyProductsJson,
} from "../src/lib/catalog";
import { summarizeLearned } from "../src/lib/page-kinds";
import type { CatalogItem, SourcePage } from "../src/lib/types";

test("parseSitemapXml distinguishes nested sitemap indexes from urlsets", () => {
  const index = parseSitemapXml(`<?xml version="1.0" encoding="UTF-8"?>
    <sitemapindex>
      <sitemap><loc>https://shop.example/sitemap_products_1.xml</loc></sitemap>
      <sitemap><loc>https://shop.example/sitemap_pages_1.xml</loc></sitemap>
    </sitemapindex>`);
  assert.equal(index.kind, "index");
  assert.deepEqual(index.locs, [
    "https://shop.example/sitemap_products_1.xml",
    "https://shop.example/sitemap_pages_1.xml",
  ]);

  const urlset = parseSitemapXml(`<?xml version="1.0" encoding="UTF-8"?>
    <urlset>
      <url><loc>https://shop.example/policies/shipping-policy</loc></url>
      <url><loc>https://shop.example/products/linen-shirt?a=1&amp;b=2</loc></url>
    </urlset>`);
  assert.equal(urlset.kind, "urlset");
  assert.deepEqual(urlset.locs, [
    "https://shop.example/policies/shipping-policy",
    "https://shop.example/products/linen-shirt?a=1&b=2",
  ]);
});

test("crawlPageCap defaults to 300 and is configurable via WELCLY_CRAWL_PAGE_CAP", () => {
  const prev = process.env.WELCLY_CRAWL_PAGE_CAP;
  try {
    delete process.env.WELCLY_CRAWL_PAGE_CAP;
    assert.equal(crawlPageCap(), 300);
    process.env.WELCLY_CRAWL_PAGE_CAP = "420";
    assert.equal(crawlPageCap(), 420);
    process.env.WELCLY_CRAWL_PAGE_CAP = "9999";
    assert.equal(crawlPageCap(), 500);
  } finally {
    if (prev === undefined) delete process.env.WELCLY_CRAWL_PAGE_CAP;
    else process.env.WELCLY_CRAWL_PAGE_CAP = prev;
  }
});

test("scoreUrl prioritizes policies, size guides, care instructions, collections, products, and blogs", () => {
  assert.ok(scoreUrl("https://shop.example/pages/size-guide") > scoreUrl("https://shop.example/collections/tops"));
  assert.ok(scoreUrl("https://shop.example/policies/terms-of-service") > scoreUrl("https://shop.example/products/tee"));
  assert.ok(scoreUrl("https://shop.example/collections/tops") > scoreUrl("https://shop.example/products/tee"));
  assert.ok(scoreUrl("https://shop.example/blogs/journal/care") > scoreUrl("https://shop.example/random"));
});

test("detectCurrency and formatPrice preserve store currency and never invent USD when unknown", () => {
  assert.equal(
    detectCurrency('<script>Shopify.currency = {"active":"GBP","rate":"1.0"};</script>'),
    "GBP",
  );
  assert.equal(
    detectCurrency('<meta property="og:price:currency" content="EUR">'),
    "EUR",
  );
  assert.equal(detectCurrency("<html><body><p>Welcome</p></body></html>"), null);

  assert.equal(formatPrice("29.00", "GBP"), "£29.00");
  assert.equal(formatPrice("45", "EUR"), "€45.00");
  assert.equal(formatPrice("29.50", null), "29.50");
  assert.equal(formatPrice("29", null), "29");

  const uk = parseShopifyProductsJson(
    {
      products: [
        {
          id: 9,
          title: "Wool Beanie",
          handle: "wool-beanie",
          product_type: "Accessories",
          tags: ["winter", "merino"],
          body_html: "<p>Soft 100% merino wool knit beanie crafted in Scotland.</p>",
          variants: [{ price: "32.00", available: true }],
        },
      ],
    },
    "https://ukshop.example",
    "2026-11-30T00:00:00Z",
    "GBP",
  );
  assert.equal(uk[0].price, "£32.00");
  assert.equal(uk[0].available, true);
  assert.match(uk[0].description || "", /merino wool/i);
});

test("catalogPageTextsFromItems chunks large catalogs without losing products or inventing dollar signs", () => {
  const items: CatalogItem[] = Array.from({ length: 120 }, (_, i) => ({
    id: `p-${i}`,
    kind: "product",
    title: `Product ${i}`,
    url: `https://ukshop.example/products/p-${i}`,
    image: null,
    price: `£${10 + i}.00`,
    price_raw: `${10 + i}.00`,
    variant: "S · M · L",
    description: `Detailed description for Product ${i} made from organic cotton and woven locally.`,
    fetched_at: "2026-11-30T00:00:00Z",
    available: true,
  }));
  const chunks = catalogPageTextsFromItems(items, 4000);
  assert.ok(chunks.length >= 3);
  const combined = chunks.join("\n");
  assert.match(combined, /Product 0/);
  assert.match(combined, /Product 119/);
  assert.match(combined, /price £10\.00/);
  assert.doesNotMatch(combined, /price \$/);
});

test("detectJsHeavy flags empty SPA shells and spares readable HTML", () => {
  const spa = `<html><body><div id="__next"></div><script src="/a.js"></script><script src="/b.js"></script><script src="/c.js"></script><script src="/d.js"></script></body></html>`;
  assert.equal(detectJsHeavy(spa, 20), true);

  const normal = `<html><body><main><h1>Shop</h1><p>${"Readable shop content. ".repeat(30)}</p></main></body></html>`;
  assert.equal(detectJsHeavy(normal, 650), false);
});

test("summarizeLearned counts pages, products, and reports found vs missing key pages", () => {
  const pages: SourcePage[] = [
    {
      id: "1",
      shop_id: "s1",
      url: "https://shop.example/",
      title: "Home",
      text: "Welcome to our shop.",
      fetched_at: "2026-11-30T00:00:00Z",
    },
    {
      id: "2",
      shop_id: "s1",
      url: "https://shop.example/policies/shipping-policy",
      title: "Shipping",
      text: "We ship across the UK in 2 to 4 days.",
      fetched_at: "2026-11-30T00:00:00Z",
    },
    {
      id: "3",
      shop_id: "s1",
      url: "https://shop.example/pages/returns",
      title: "Returns",
      text: "Returns accepted within 30 days for a full refund.",
      fetched_at: "2026-11-30T00:00:00Z",
    },
  ];
  const catalog: CatalogItem[] = [
    {
      id: "p1",
      kind: "product",
      title: "Mug",
      url: "https://shop.example/products/mug",
      image: null,
      price: "£14.00",
      price_raw: "14.00",
      variant: null,
      description: null,
      fetched_at: "2026-11-30T00:00:00Z",
    },
  ];
  const summary = summarizeLearned(pages, catalog);
  assert.equal(summary.pagesCount, 3);
  assert.equal(summary.productsCount, 1);
  assert.deepEqual(summary.found, ["Shipping", "Returns"]);
  assert.ok(summary.missing.includes("FAQ"));
  assert.ok(summary.missing.includes("Contact"));
  assert.ok(summary.missing.includes("Size & care"));
});
