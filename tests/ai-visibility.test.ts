import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blockedBots,
  hasProductJsonLd,
  hasValidSitemap,
  llmsTxt,
  productFeed,
  productFeedXml,
  sitemapUrlsFromRobots,
  visibilityChecks,
} from "../src/lib/ai-visibility";
import { extractJsonLdCatalog, shopifyProductToItem } from "../src/lib/catalog";
import type { CatalogItem, SourcePage } from "../src/lib/types";

const item = (over: Partial<CatalogItem> = {}): CatalogItem => ({
  id: "p1",
  kind: "product",
  title: "Linen Shirt",
  url: "https://s.test/products/linen",
  image: "https://s.test/a.jpg",
  price: "£40",
  price_raw: "40",
  variant: null,
  description: "Soft linen.",
  fetched_at: "2026-12-01T00:00:00.000Z",
  available: true,
  ...over,
});

const page = (url: string, title: string): SourcePage => ({
  id: url,
  shop_id: "s",
  url,
  title,
  text: `${title} text`,
  fetched_at: "2026-12-01T00:00:00.000Z",
});

test("robots.txt: full and /products blocks only, specific groups win over *", () => {
  assert.deepEqual(
    blockedBots("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /cart"),
    ["GPTBot"],
  );
  assert.deepEqual(
    blockedBots("User-agent: PerplexityBot\nDisallow: /products/\n\nUser-agent: *\nDisallow: /cart"),
    ["PerplexityBot"],
  );
  assert.equal(blockedBots("User-agent: *\nDisallow: /").length, 6);
  assert.equal(
    blockedBots("User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /").includes(
      "OAI-SearchBot",
    ),
    false,
  );
  assert.deepEqual(blockedBots("User-agent: *\nDisallow:"), []);
});

test("sitemap and Product JSON-LD signal detectors", () => {
  assert.deepEqual(
    sitemapUrlsFromRobots(
      "Sitemap: https://s.test/custom-sitemap.xml\nSitemap: https://other.test/evil.xml",
      "https://s.test",
    ),
    ["https://s.test/custom-sitemap.xml", "https://s.test/sitemap.xml"],
  );
  assert.equal(hasValidSitemap('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'), true);
  assert.equal(hasValidSitemap('<sitemapindex><sitemap></sitemap></sitemapindex>'), true);
  assert.equal(hasValidSitemap("<html><body>Not found</body></html>"), false);

  assert.equal(
    hasProductJsonLd(
      '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Mug"}</script>',
    ),
    true,
  );
  assert.equal(
    hasProductJsonLd(
      '<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["ProductGroup"]}]}</script>',
    ),
    true,
  );
  assert.equal(
    hasProductJsonLd(
      '<script type="application/ld+json">{"@type":"Organization","name":"Shop"}</script>',
    ),
    false,
  );
});

test("readiness checks count real verifiable signals without arbitrary weights", () => {
  const pages = [
    page("https://s.test/policies/shipping-policy", "Shipping policy"),
    page("https://s.test/policies/refund-policy", "Refund policy"),
  ];
  const full = visibilityChecks({
    catalog: [item({ structured: true })],
    pages,
    robots: "User-agent: *\nDisallow: /cart",
    hasLlmsTxt: true,
    hasSitemap: true,
    hasProductJsonLd: true,
  });
  assert.equal(full.passed, 9);
  assert.equal(full.total, 9);
  assert.equal(full.score, 100);
  assert.ok(full.checks.some((c) => c.id === "json_ld" && c.ok));
  assert.ok(full.checks.some((c) => c.id === "sitemap" && c.ok));

  const empty = visibilityChecks({
    catalog: [],
    pages: [],
    robots: null,
    hasLlmsTxt: false,
    hasSitemap: false,
    hasProductJsonLd: false,
  });
  assert.equal(empty.passed, 0);
  assert.equal(empty.total, 9);
  assert.equal(empty.score, 0);
  assert.ok(empty.checks.every((c) => c.fix.length > 10));
});

test("productFeed follows OpenAI ACP and Google Merchant specs with no invented values", () => {
  const fixture: CatalogItem[] = [
    // Valid product with relative URLs and explicit brand
    item({
      id: "https://s.test/products/very-long-product-handle-that-exceeds-fifty-characters-easily",
      title: "Organic Linen Shirt",
      url: "/products/linen-shirt",
      image: "/images/linen.jpg",
      price: "£40",
      price_raw: "40",
      brand: "North Loom",
      available: true,
    }),
    // Product with variants -> one row per variant with item_group_id
    item({
      id: "hoodie-100",
      title: "Heavyweight Hoodie",
      url: "https://s.test/products/hoodie",
      image: "https://s.test/hoodie.png",
      price: "$85.00",
      price_raw: "85.00",
      available: true,
      variants: [
        { id: "41001", title: "Small", available: true, price: "$85.00" },
        { id: "41002", title: "Large", available: false, price: "$90.00" },
      ],
    }),
    // Missing currency (bare number, no currency hint) -> skipped
    item({ id: "no-curr", price: "25.00", price_raw: "25.00", currency: null }),
    // Missing image -> skipped
    item({ id: "no-img", image: null }),
    // SVG image -> skipped
    item({ id: "svg-img", image: "/demo/mug.svg" }),
    // Unknown availability -> skipped (never guessed)
    item({ id: "no-avail", available: null }),
    // Service (not a product) -> skipped
    item({ id: "svc-1", kind: "service" }),
  ];

  const feed = productFeed({ name: "Mae Shop", site_url: "https://s.test" }, fixture);
  assert.equal(feed.length, 3);

  const first = feed[0];
  assert.ok(first.id.length <= 50);
  assert.equal(first.id, first.item_id);
  assert.equal(first.link, "https://s.test/products/linen-shirt");
  assert.equal(first.image_link, "https://s.test/images/linen.jpg");
  assert.equal(first.price, "40.00 GBP");
  assert.equal(first.availability, "in_stock");
  assert.equal(first.brand, "North Loom");
  assert.equal(first.seller_name, "Mae Shop");
  assert.equal(first.seller_url, "https://s.test/");
  assert.equal(first.enable_search, true);
  assert.equal(first.enable_checkout, false);
  assert.equal("item_group_id" in first, false);

  const v1 = feed[1];
  const v2 = feed[2];
  assert.equal(v1.id, "41001");
  assert.equal(v1.item_group_id, "hoodie-100");
  assert.equal(v1.title, "Heavyweight Hoodie - Small");
  assert.equal(v1.link, "https://s.test/products/hoodie?variant=41001");
  assert.equal(v1.price, "85.00 USD");
  assert.equal(v1.availability, "in_stock");
  assert.equal("brand" in v1, false, "brand omitted when not known from store data");

  assert.equal(v2.id, "41002");
  assert.equal(v2.item_group_id, "hoodie-100");
  assert.equal(v2.title, "Heavyweight Hoodie - Large");
  assert.equal(v2.price, "90.00 USD");
  assert.equal(v2.availability, "out_of_stock");
});

test("productFeedXml emits valid escaped Google Merchant RSS 2.0 XML", () => {
  const xml = productFeedXml(
    { name: "Mae & Co", site_url: "https://s.test" },
    [
      item({
        id: "p1",
        title: "Linen & Cotton Shirt",
        brand: "North Loom",
        price: "£40.00",
        available: true,
      }),
      item({ id: "bad", available: null }),
    ],
  );
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns:g="http:\/\/base\.google\.com\/ns\/1\.0"/);
  assert.match(xml, /<title>Mae &amp; Co<\/title>/);
  assert.match(xml, /<g:title>Linen &amp; Cotton Shirt<\/g:title>/);
  assert.match(xml, /<g:price>40\.00 GBP<\/g:price>/);
  assert.match(xml, /<g:availability>in_stock<\/g:availability>/);
  assert.match(xml, /<g:brand>North Loom<\/g:brand>/);
  assert.doesNotMatch(xml, /<g:id>bad<\/g:id>/);
});

test("llms.txt uses shop data and resolves relative links to absolute URLs", () => {
  const txt = llmsTxt(
    { name: "Mae Shop", site_url: "https://s.test" },
    [page("/about", "About us")],
    [item({ url: "/products/linen" }), item({ id: "p2", title: "Old Hat", available: false })],
  );
  assert.match(txt, /^# Mae Shop/);
  assert.match(txt, /- \[About us\]\(https:\/\/s\.test\/about\)/);
  assert.match(txt, /- \[Linen Shirt\]\(https:\/\/s\.test\/products\/linen\): £40/);
  assert.match(txt, /Old Hat.*\(sold out\)/);
});

test("catalog extractors record brand, currency and JSON-LD availability when present", () => {
  const shopify = shopifyProductToItem(
    {
      id: 99,
      title: "Trail Shoe",
      handle: "trail-shoe",
      vendor: "Allbirds",
      featured_image: "https://cdn.s.test/shoe.jpg",
      variants: [
        { id: 1001, title: "9", price: "120.00", available: true },
        { id: 1002, title: "10", price: "120.00", available: false },
      ],
    },
    "https://s.test",
    "2026-12-07T00:00:00.000Z",
    "USD",
  );
  assert.equal(shopify?.brand, "Allbirds");
  assert.equal(shopify?.currency, "USD");

  const html = `<html><head><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Ceramic Cup",
    brand: { "@type": "Brand", name: "Kiln Works" },
    image: "https://s.test/cup.jpg",
    offers: {
      "@type": "Offer",
      price: "18.50",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
    },
  })}</script></head></html>`;
  const extracted = extractJsonLdCatalog(html, "https://s.test/products/cup");
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].brand, "Kiln Works");
  assert.equal(extracted[0].currency, "EUR");
  assert.equal(extracted[0].available, true);
  assert.equal(extracted[0].structured, true);
});
