import test from "node:test";
import assert from "node:assert/strict";
import { isOneTypoAway, retrieve } from "../src/lib/answers";
import { guidedSellingReply, parseWooProductsJson } from "../src/lib/catalog";
import { anonymizeQuestion, parseBulkQa } from "../src/lib/qa-import";
import { demoPages, demoShop } from "../src/lib/demo";
import type { CatalogItem } from "../src/lib/types";

test("1-edit typo recovery matches misspelled shop terms without inventing unrelated matches", () => {
  assert.equal(isOneTypoAway("espreso", "espresso"), true);
  assert.equal(isOneTypoAway("canda", "canada"), true);
  assert.equal(isOneTypoAway("retun", "return"), true);
  assert.equal(isOneTypoAway("retunr", "return"), true);
  assert.equal(isOneTypoAway("submarine", "shipping"), false);

  const hits = retrieve("Do you ship to Canda?", demoPages, demoShop.name);
  assert.ok(hits.length > 0, "Expected 'Canda' typo to match Canada shipping passage");
  assert.match(hits[0].text, /Canada/i);

  const unrelated = retrieve("Do you sell submarines?", demoPages, demoShop.name);
  assert.equal(unrelated.length, 0);
});

test("Guided Selling generates budget chips from real catalog prices", () => {
  const catalog: CatalogItem[] = [
    {
      id: "1",
      kind: "product",
      title: "House Espresso",
      url: "https://shop.example/products/espresso",
      image: null,
      price: "£9.50",
      price_raw: "9.50",
      variant: "250g",
      description: "Rich espresso.",
      fetched_at: "2026-11-30T00:00:00Z",
      available: true,
    },
    {
      id: "2",
      kind: "product",
      title: "Ceramic Pour-Over Dripper",
      url: "https://shop.example/products/dripper",
      image: null,
      price: "£28.00",
      price_raw: "28.00",
      variant: "White",
      description: "Porcelain dripper.",
      fetched_at: "2026-11-30T00:00:00Z",
      available: true,
    },
    {
      id: "3",
      kind: "product",
      title: "Sold Out Grinder",
      url: "https://shop.example/products/grinder",
      image: null,
      price: "£120.00",
      price_raw: "120.00",
      variant: null,
      description: null,
      fetched_at: "2026-11-30T00:00:00Z",
      available: false,
    },
  ];
  const res = guidedSellingReply("Can you help me choose a gift?", catalog);
  assert.ok(res);
  assert.equal(res.items.length, 2); // skips sold out item
  assert.ok(res.chips.some((c) => /^Under £\d+/.test(c)));
  assert.equal(guidedSellingReply("What are your opening hours?", catalog), null);
});

test("WooCommerce Store API parser extracts price, currency, stock, and attributes", () => {
  const items = parseWooProductsJson(
    [
      {
        id: 42,
        name: "Merino Wool Beanie",
        permalink: "https://wool.example/product/merino-beanie/",
        short_description: "<p>Soft 100% merino wool.</p>",
        is_in_stock: true,
        images: [{ src: "https://wool.example/img/beanie.jpg" }],
        prices: {
          price: "2499",
          currency_minor_unit: 2,
          currency_symbol: "£",
          currency_code: "GBP",
        },
        attributes: [{ name: "Color", terms: [{ name: "Navy" }, { name: "Oat" }] }],
      },
    ],
    "https://wool.example",
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].id, "woo-42");
  assert.equal(items[0].price, "£24.99");
  assert.equal(items[0].available, true);
  assert.equal(items[0].variant, "Navy, Oat");
  assert.equal(items[0].image, "https://wool.example/img/beanie.jpg");
});

test("Bulk Q&A importer parses CSV and Q:/A: formats and anonymizes PII", () => {
  const csv = [
    "question,answer",
    '"Do you gift wrap?","Yes, complimentary gift wrap is available, just tick the box at checkout."',
    '"Do you offer student discounts?","Yes, 10% off with a valid student ID."',
  ].join("\n");
  const fromCsv = parseBulkQa(csv);
  assert.equal(fromCsv.length, 2);
  assert.equal(fromCsv[0].question, "Do you gift wrap?");
  assert.match(fromCsv[0].answer, /tick the box/);

  const qaText =
    "Q: Can I change my delivery address?\nA: Email us within 2 hours of placing the order.\n\nQ: Are beans ground to order?\nA: Yes, choose whole bean or espresso grind.";
  const fromBlocks = parseBulkQa(qaText);
  assert.equal(fromBlocks.length, 2);
  assert.equal(fromBlocks[1].question, "Are beans ground to order?");

  assert.equal(
    anonymizeQuestion("My email is alice@shop.co and phone is +44 20 7946 0958"),
    "My email is [redacted-email] and phone is [redacted-phone]",
  );
});
