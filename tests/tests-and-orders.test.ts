import test from "node:test";
import assert from "node:assert/strict";
import { judgeAnswer } from "../src/lib/answer-tests";
import { decryptSecret, encryptSecret } from "../src/lib/secrets";
import {
  describeOrder,
  lookupOrder,
  normalizeOrderNumber,
  normalizeShopDomain,
  NOT_FOUND_REPLY,
} from "../src/lib/shopify-orders";
import { answerQuestion } from "../src/lib/answers";
import { demoPages, demoShop } from "../src/lib/demo";

// ---------- Answer tests ----------

test("answer test passes when the answer mentions the expected text, in any case or spacing", () => {
  const t = { expect: "30-day  returns", expect_unknown: false };
  assert.equal(judgeAnswer(t, { content: "We offer 30-day returns.", unknown: false }), "pass");
  assert.equal(judgeAnswer(t, { content: "We offer 14-day returns.", unknown: false }), "fail");
});

test("answer test reads product card prices too", () => {
  const t = { expect: "$89", expect_unknown: false };
  const answer = {
    content: "Here it is.",
    unknown: false,
    cards: [{ title: "Sage Sherpa Parka", price: "$89.00" }] as never,
  };
  assert.equal(judgeAnswer(t, answer), "pass");
});

test("'should say I don't know' passes only when the chatbot declines", () => {
  const t = { expect: "", expect_unknown: true };
  assert.equal(judgeAnswer(t, { content: "I don't know.", unknown: true }), "pass");
  assert.equal(judgeAnswer(t, { content: "Yes, laptops are $999.", unknown: false }), "fail");
});

test("an 'I don't know' fails a test that expects an answer", () => {
  assert.equal(judgeAnswer({ expect: "", expect_unknown: false }, { content: "I don't know.", unknown: true }), "fail");
});

// ---------- Secrets ----------

process.env.WELCLY_SECRET_KEY ||= "test-only-secret-key";

test("without a key outside development, secrets are refused rather than stored weakly", () => {
  const saved = process.env.WELCLY_SECRET_KEY;
  delete process.env.WELCLY_SECRET_KEY;
  try {
    assert.throws(() => encryptSecret("x"), /not set up/);
  } finally {
    process.env.WELCLY_SECRET_KEY = saved;
  }
});

test("secrets round-trip and are not stored in plain text", () => {
  const packed = encryptSecret("shpat_example_token_123");
  assert.ok(!packed.includes("shpat"));
  assert.equal(decryptSecret(packed), "shpat_example_token_123");
});

test("a tampered secret does not decrypt", () => {
  const packed = encryptSecret("shpat_example_token_123").split(".");
  packed[3] = Buffer.from("tampered").toString("base64");
  assert.throws(() => decryptSecret(packed.join(".")));
});

// ---------- Shopify order lookup ----------

const order = {
  name: "#1001",
  email: "Sam@Example.test",
  createdAt: "2026-11-10T10:00:00Z",
  cancelledAt: null,
  displayFinancialStatus: "PAID",
  displayFulfillmentStatus: "FULFILLED",
  fulfillments: [
    { displayStatus: "IN_TRANSIT", trackingInfo: [{ company: "Royal Mail", number: "RM123", url: null }] },
  ],
};

function shopify(nodes: unknown[]) {
  const calls: { url: string; body: string; token: string | null }[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    calls.push({
      url,
      body: String(init?.body),
      token: new Headers(init?.headers).get("x-shopify-access-token"),
    });
    return new Response(JSON.stringify({ data: { orders: { nodes } } }), { status: 200 });
  };
  return { calls, fetchImpl };
}

test("order number and matching email return the status and tracking", async () => {
  const { calls, fetchImpl } = shopify([order]);
  const r = await lookupOrder({ domain: "a.myshopify.com", token: "t0ken", orderNumber: "#1001", email: "sam@example.test", fetchImpl });
  assert.equal(r.found, true);
  assert.match(r.reply, /Order #1001, placed 10 November, has shipped\./);
  assert.match(r.reply, /Royal Mail: RM123/);
  assert.equal(calls[0].token, "t0ken");
  assert.match(calls[0].url, /^https:\/\/a\.myshopify\.com\/admin\/api\/[\d-]+\/graphql\.json$/);
});

test("a wrong email gets exactly the same reply as a missing order", async () => {
  const wrong = await lookupOrder({ domain: "a.myshopify.com", token: "t", orderNumber: "1001", email: "other@example.test", fetchImpl: shopify([order]).fetchImpl });
  const missing = await lookupOrder({ domain: "a.myshopify.com", token: "t", orderNumber: "1001", email: "sam@example.test", fetchImpl: shopify([]).fetchImpl });
  assert.equal(wrong.found, false);
  assert.equal(wrong.reply, NOT_FOUND_REPLY);
  assert.equal(missing.reply, wrong.reply);
});

test("an order without an email on it never matches", async () => {
  const r = await lookupOrder({ domain: "a.myshopify.com", token: "t", orderNumber: "1001", email: "", fetchImpl: shopify([{ ...order, email: null }]).fetchImpl });
  assert.equal(r.found, false);
});

test("a different order whose number contains the digits does not match", async () => {
  const r = await lookupOrder({ domain: "a.myshopify.com", token: "t", orderNumber: "1001", email: "sam@example.test", fetchImpl: shopify([{ ...order, name: "#10010" }]).fetchImpl });
  assert.equal(r.found, false);
});

test("order states read as plain sentences", () => {
  assert.match(describeOrder({ ...order, cancelledAt: "2026-11-11T00:00:00Z" }), /was cancelled/);
  assert.match(describeOrder({ ...order, displayFulfillmentStatus: "UNFULFILLED", fulfillments: [] }), /confirmed and not shipped yet/);
  assert.match(describeOrder({ ...order, fulfillments: [{ displayStatus: "DELIVERED", trackingInfo: [] }] }), /has been delivered/);
});

test("order numbers and shop domains are normalized safely", () => {
  assert.equal(normalizeOrderNumber("order #1001 please"), "1001");
  assert.equal(normalizeOrderNumber("no number"), null);
  assert.equal(normalizeShopDomain("https://Rankpilot-xk8wrvgu.myshopify.com/admin"), "rankpilot-xk8wrvgu.myshopify.com");
  assert.equal(normalizeShopDomain("evil.com/x.myshopify.com"), null);
  assert.equal(normalizeShopDomain("shop.example.com"), null);
});

// ---------- Chat flow ----------

test("'where is my order' asks for number and email only when the shop turned lookup on", async () => {
  const off = await answerQuestion(demoShop, demoPages, "Where is my order?");
  assert.equal(off.unknown, true);
  assert.notEqual(off.prompt, "order");
  const on = await answerQuestion({ ...demoShop, order_lookup_enabled: true }, demoPages, "Where is my order?");
  assert.equal(on.prompt, "order");
  assert.equal(on.unknown, false);
});
