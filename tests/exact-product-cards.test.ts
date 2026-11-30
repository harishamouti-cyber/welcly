import test from "node:test";
import assert from "node:assert/strict";
import {
  extractJsonLdCatalog,
  extractOpenGraphProduct,
  findMentionedCatalogItems,
  matchCatalogItems,
  mergeCatalog,
  parseShopifyProductsJson,
  resolveProductImage,
} from "../src/lib/catalog";
import type { CatalogItem, Shop, SourcePage } from "../src/lib/types";

process.env.WELCLY_LOCAL_MODE = "true";

async function loadChat() {
  const answers = await import("../src/lib/answers");
  const providers = await import("../src/lib/providers");
  return { ...answers, setProviderFetch: providers.setProviderFetch };
}

const NOW = "2026-11-30T00:00:00.000Z";

const SAMPLE_CATALOG: CatalogItem[] = [
  {
    id: "p-boot-black",
    kind: "product",
    title: "Classic Leather Boot - Black",
    url: "https://shop.example/products/classic-leather-boot-black",
    image: "https://cdn.shop.example/images/boot-black.jpg",
    price: "$180.00",
    price_raw: "180.00",
    variant: "US 8 · US 9 · US 10",
    description: "Waterproof full-grain leather boot in black with Vibram sole.",
    fetched_at: NOW,
    available: true,
    variant_id: "1001",
  },
  {
    id: "p-boot-brown",
    kind: "product",
    title: "Classic Leather Boot - Brown",
    url: "https://shop.example/products/classic-leather-boot-brown",
    image: "https://cdn.shop.example/images/boot-brown.jpg",
    price: "$180.00",
    price_raw: "180.00",
    variant: "US 8 · US 9 · US 10",
    description: "Waterproof insulated leather boot in chestnut brown for cold weather.",
    fetched_at: NOW,
    available: true,
    variant_id: "1002",
  },
  {
    id: "p-parka",
    kind: "product",
    title: "Sage Sherpa Parka",
    url: "https://shop.example/products/sage-sherpa-parka",
    image: "https://cdn.shop.example/images/sage-parka.webp",
    price: "$129.00",
    price_raw: "129.00",
    variant: "S · M · L",
    description: "Insulated winter parka lined with soft sherpa fleece for cold weather.",
    fetched_at: NOW,
    available: true,
    variant_id: "1003",
  },
  {
    id: "p-steam",
    kind: "product",
    title: "Garment Steamer Pro",
    url: "https://shop.example/products/garment-steamer-pro",
    image: "https://cdn.shop.example/images/steamer.jpg",
    price: "$49.00",
    price_raw: "49.00",
    variant: "220V",
    description: "Fast handheld steam care for wool coats and linen shirts.",
    fetched_at: NOW,
    available: true,
    variant_id: "1004",
  },
];

const SAMPLE_SHOP: Shop = {
  id: "shop-exact-test",
  slug: "exact-shop",
  name: "North Trail Goods",
  site_url: "https://shop.example",
  greeting: "Welcome to North Trail Goods.",
  unknown_reply: "I am not sure about that.",
  brand_color: "#2438A8",
  visits_enabled: false,
  notify_email: null,
  owner_id: null,
  claim_hash: null,
  created_at: NOW,
  message_count: 0,
  message_period: "2026-11",
  catalog: SAMPLE_CATALOG,
  catalog_fetched_at: NOW,
};

const SAMPLE_PAGES: SourcePage[] = [
  {
    id: "page-products",
    shop_id: SAMPLE_SHOP.id,
    url: "https://shop.example/products.json",
    title: "Products",
    text: SAMPLE_CATALOG.map(
      (c) => `Product: ${c.title}, options ${c.variant}, price ${c.price}, in stock, ${c.description}.`,
    ).join("\n"),
    fetched_at: NOW,
  },
  {
    id: "page-returns",
    shop_id: SAMPLE_SHOP.id,
    url: "https://shop.example/returns",
    title: "Returns policy",
    text: "Unworn items can be returned within 30 days of delivery for a full refund.",
    fetched_at: NOW,
  },
];

test("resolveProductImage resolves relative URLs and rejects dummy/placeholder/svg images", () => {
  assert.equal(
    resolveProductImage("/cdn/products/jacket.webp", "https://shop.example/products/jacket"),
    "https://shop.example/cdn/products/jacket.webp",
  );
  assert.equal(
    resolveProductImage("//cdn.shopify.com/s/files/mug.jpg", "https://shop.example"),
    "https://cdn.shopify.com/s/files/mug.jpg",
  );
  assert.equal(resolveProductImage("https://shop.example/images/placeholder.png"), null);
  assert.equal(resolveProductImage("https://shop.example/assets/no-image.jpg"), null);
  assert.equal(resolveProductImage("https://shop.example/logo.svg"), null);
  assert.equal(resolveProductImage("data:image/png;base64,AAAA"), null);
});

test("JSON-LD, OpenGraph, and Shopify parsers extract real product images from modern formats", () => {
  const jsonLdHtml = `
    <html>
      <head>
        <meta property="og:image:secure_url" content="/media/real-parka.jpg" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "ProductGroup",
            "name": "Sage Sherpa Parka",
            "url": "/products/sage-sherpa-parka",
            "hasVariant": [{ "@type": "Product", "image": [{ "@type": "ImageObject", "contentUrl": "/media/variant-parka.webp" }] }],
            "offers": { "@type": "Offer", "price": "129.00", "priceCurrency": "USD" }
          }
        </script>
      </head>
      <body><main><img itemprop="image" data-src="/media/gallery-parka.jpg" /></main></body>
    </html>
  `;
  const [ldItem] = extractJsonLdCatalog(jsonLdHtml, "https://shop.example/products/sage-sherpa-parka", NOW);
  assert.equal(ldItem?.image, "https://shop.example/media/variant-parka.webp");

  const ogHtml = `
    <html>
      <head><title>Wool Scarf</title><meta property="product:price:amount" content="45.00" /></head>
      <body>
        <header><img class="site-logo" src="/images/logo.png" /></header>
        <main class="product-gallery">
          <img src="/images/placeholder.png" alt="loading" />
          <img data-src="/images/wool-scarf-photo.jpg" alt="Wool Scarf" />
        </main>
      </body>
    </html>
  `;
  const ogItem = extractOpenGraphProduct(ogHtml, "https://shop.example/products/wool-scarf", NOW);
  assert.equal(ogItem?.image, "https://shop.example/images/wool-scarf-photo.jpg");

  const [shopifyItem] = parseShopifyProductsJson(
    {
      products: [
        {
          id: 99,
          title: "Canvas Tote",
          handle: "canvas-tote",
          variants: [
            {
              id: 500,
              price: "34.00",
              available: true,
              featured_image: { src: "//cdn.shopify.com/canvas-tote.jpg" },
            },
          ],
        },
      ],
    },
    "https://shop.example",
    NOW,
    "USD",
  );
  assert.equal(shopifyItem?.image, "https://cdn.shopify.com/canvas-tote.jpg");
});

test("mergeCatalog deduplicates trailing slashes and never overwrites a real image with null", () => {
  const merged = mergeCatalog(
    [SAMPLE_CATALOG[0]],
    [
      {
        ...SAMPLE_CATALOG[0],
        url: "https://shop.example/products/classic-leather-boot-black/",
        image: null,
        price: null,
        variant_id: null,
        available: undefined,
      },
    ],
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].image, "https://cdn.shop.example/images/boot-black.jpg");
  assert.equal(merged[0].price, "$180.00");
  assert.equal(merged[0].variant_id, "1001");
  assert.equal(merged[0].available, true);
});

test("matchCatalogItems returns only the exact requested product and avoids false substring matches", () => {
  const blackOnly = matchCatalogItems(
    "How much is the Classic Leather Boot - Black?",
    SAMPLE_CATALOG,
    3,
  );
  assert.equal(blackOnly.length, 1);
  assert.equal(blackOnly[0].id, "p-boot-black");
  assert.equal(blackOnly[0].image, "https://cdn.shop.example/images/boot-black.jpg");

  // "tea" must never match "steam" / "Steamer".
  const teaHits = matchCatalogItems("Do you sell green tea?", SAMPLE_CATALOG, 3);
  assert.equal(teaHits.length, 0);
});

test("findMentionedCatalogItems preserves exact recommendation order and longest title match", () => {
  const mentioned = findMentionedCatalogItems(
    "For winter we recommend the Sage Sherpa Parka ($129.00) paired with the Classic Leather Boot - Brown ($180.00).",
    SAMPLE_CATALOG,
    3,
  );
  assert.deepEqual(
    mentioned.map((c) => c.id),
    ["p-parka", "p-boot-brown"],
  );
  assert.deepEqual(
    mentioned.map((c) => c.image),
    [
      "https://cdn.shop.example/images/sage-parka.webp",
      "https://cdn.shop.example/images/boot-brown.jpg",
    ],
  );
});

test("'Which product is this?' returns the exact active storefront product with its real image", async () => {
  const { answerQuestion } = await loadChat();
  const reply = await answerQuestion(
    SAMPLE_SHOP,
    SAMPLE_PAGES,
    "Which product is this?",
    {
      searchOnly: true,
      pageUrl: "https://shop.example/products/classic-leather-boot-black?variant=1001",
    },
  );
  assert.equal(reply.unknown, false);
  assert.equal(reply.cards?.length, 1);
  assert.equal(reply.cards?.[0].id, "p-boot-black");
  assert.equal(reply.cards?.[0].image, "https://cdn.shop.example/images/boot-black.jpg");
  assert.match(reply.content, /Classic Leather Boot - Black/);
});

test("asking about a specific product returns exactly that product with its real image, while pure policy questions attach no cards", async () => {
  const { answerQuestion } = await loadChat();
  const specific = await answerQuestion(
    SAMPLE_SHOP,
    SAMPLE_PAGES,
    "Tell me about the Sage Sherpa Parka",
    { searchOnly: true },
  );
  assert.equal(specific.unknown, false);
  assert.equal(specific.cards?.length, 1);
  assert.equal(specific.cards?.[0].id, "p-parka");
  assert.equal(specific.cards?.[0].image, "https://cdn.shop.example/images/sage-parka.webp");

  const policy = await answerQuestion(
    SAMPLE_SHOP,
    SAMPLE_PAGES,
    "What is your return policy?",
    { searchOnly: true },
  );
  assert.equal(policy.unknown, false);
  assert.equal(policy.cards?.length || 0, 0);
});

test("when the assistant recommends specific products, cards lock onto those exact products with their real images", async () => {
  const { answerQuestion, setProviderFetch } = await loadChat();
  const prevKey = process.env.TOKENROUTER_API_KEY;
  process.env.TOKENROUTER_API_KEY = "test-key";
  setProviderFetch(async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                unknown: false,
                answer:
                  "For cold weather I recommend the Sage Sherpa Parka ($129.00) and the Classic Leather Boot - Brown ($180.00). What size are you looking for?",
                citations: [
                  {
                    page_id: "page-products",
                    quote: "Sage Sherpa Parka, options S · M · L, price $129.00",
                  },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  try {
    const reply = await answerQuestion(
      SAMPLE_SHOP,
      SAMPLE_PAGES,
      "What do you recommend for cold weather?",
    );
    assert.equal(reply.unknown, false);
    assert.deepEqual(
      reply.cards?.map((c) => c.id),
      ["p-parka", "p-boot-brown"],
    );
    assert.deepEqual(
      reply.cards?.map((c) => c.image),
      [
        "https://cdn.shop.example/images/sage-parka.webp",
        "https://cdn.shop.example/images/boot-brown.jpg",
      ],
    );
  } finally {
    setProviderFetch(null);
    if (prevKey === undefined) delete process.env.TOKENROUTER_API_KEY;
    else process.env.TOKENROUTER_API_KEY = prevKey;
  }
});
