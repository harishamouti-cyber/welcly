import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

const tee = { id: "1", kind: "product", title: "Linen Shirt", url: "https://shop.example/products/linen-shirt", image: null, price: "£40", price_raw: "40", variant: null, description: null, fetched_at: "", variant_id: "11" } as const;
const variants = [
  { title: "Blue / S", available: true },
  { title: "Blue / M", available: false },
  { title: "White / M", available: true },
];

test("stock: the exact option combination, sizes only when clearly a size", async () => {
  const { requestedOptions, stockReply, liveStockAnswer } = await import("../src/lib/stock");
  assert.deepEqual(requestedOptions("Is the blue one in M available?", variants).sort(), ["Blue", "M"]);
  assert.deepEqual(requestedOptions("I'm wondering if blue is available", variants), ["Blue"], "the m in I'm is not size M");
  assert.match(stockReply(tee as never, ["Blue", "M"], variants)!.content, /sold out right now\. Still in stock: Blue \/ S, White \/ M/);
  assert.match(stockReply(tee as never, ["White", "M"], variants)!.content, /^Yes, Linen Shirt in White \/ M is in stock/);
  assert.match(stockReply(tee as never, ["M"], variants)!.content, /in stock in White \/ M; sold out in Blue \/ M/);
  assert.equal(stockReply(tee as never, ["Red"], variants), null, "an option it doesn't have: normal answer path");
  const fetcher = async (url: URL) => {
    assert.equal(url.href, "https://shop.example/products/linen-shirt.js");
    return { ok: true, json: async () => ({ variants }) };
  };
  const live = await liveStockAnswer("Do you have the linen shirt in white, size M?", [tee as never], undefined, fetcher);
  assert.match(live!.content, /White \/ M is in stock/);
  assert.equal(await liveStockAnswer("What is it made of?", [tee as never], undefined, fetcher), null);
});

test("returns: the order reference is read from the chat's return form", async () => {
  const { returnOrderRef, checkReturnOrder } = await import("../src/lib/returns");
  assert.equal(returnOrderRef("Return / exchange request\nOrder: #1042\nToo small"), "1042");
  assert.equal(returnOrderRef("Do you ship to Spain?"), null);
  assert.equal(await checkReturnOrder({ id: "no-store", shopify_domain: null } as never, "Return / exchange request\nOrder: 1042", "a@b.com"), null, "no store connected: nothing added");
});

test("owner replies: no translation for English shoppers or without a model", async () => {
  const { translateOwnerReply } = await import("../src/lib/answers");
  const shop = { id: "t", slug: "t" } as never;
  assert.equal(await translateOwnerReply(shop, "Yes, it ships tomorrow.", "Does it ship tomorrow?"), null);
  process.env.WELCLY_MODEL_OFF = "true";
  assert.equal(await translateOwnerReply(shop, "Yes, it ships tomorrow.", "¿Se envía mañana? Necesito saberlo"), null);
});
