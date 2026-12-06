import test from "node:test";
import assert from "node:assert/strict";
import { handleRpc, MCP_TOOLS } from "../src/lib/mcp";
import { demoPages, demoShop } from "../src/lib/demo";

const shop = {
  ...demoShop,
  catalog: [
    { id: "1", kind: "product", title: "House espresso", url: "https://northbank.example/products/espresso", image: null, price: "£9.50", price_raw: "9.50", variant: null, description: "Chocolate and toasted hazelnut.", fetched_at: "", available: true },
    { id: "2", kind: "product", title: "Enamel mug", url: "https://northbank.example/products/mug", image: null, price: "£14.00", price_raw: "14.00", variant: null, description: "White enamel.", fetched_at: "", available: false },
  ],
} as never;
const pages = async () => demoPages;
const call = (method: string, params?: Record<string, unknown>, id: number | undefined = 1) =>
  handleRpc(shop, pages, { jsonrpc: "2.0", ...(id === undefined ? {} : { id }), method, params });

test("an AI tool can connect: the handshake agrees a protocol version", async () => {
  const r = (await call("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test" } }))!;
  const result = r.result as { protocolVersion: string; capabilities: { tools: object }; serverInfo: { name: string } };
  assert.equal(result.protocolVersion, "2025-03-26");
  assert.ok(result.capabilities.tools);
  assert.match(result.serverInfo.name, /^welcly-/);
  const unknownVersion = (await call("initialize", { protocolVersion: "1999-01-01" }))!.result as { protocolVersion: string };
  assert.equal(unknownVersion.protocolVersion, "2025-06-18");
  assert.equal(await call("notifications/initialized", undefined, undefined), null);
});

test("it lists three read-only tools", async () => {
  const r = (await call("tools/list"))!.result as { tools: typeof MCP_TOOLS };
  assert.deepEqual(r.tools.map((t) => t.name), ["ask_shop", "search_products", "shop_info"]);
  assert.ok(r.tools.every((t) => t.annotations.readOnlyHint));
});

test("ask_shop answers from the shop's pages with the source, and says so when they don't", async () => {
  const yes = (await call("tools/call", { name: "ask_shop", arguments: { question: "Do you ship to Canada?" } }))!.result as {
    content: { text: string }[];
    structuredContent: { unknown: boolean; sources: { url: string }[] };
  };
  assert.equal(yes.structuredContent.unknown, false);
  assert.match(yes.content[0].text, /Canada/);
  assert.ok(yes.structuredContent.sources[0].url.startsWith("http"));
  const no = (await call("tools/call", { name: "ask_shop", arguments: { question: "Do you sell plane tickets?" } }))!.result as {
    content: { text: string }[];
    structuredContent: { unknown: boolean; answer: string | null };
  };
  assert.equal(no.structuredContent.unknown, true);
  assert.equal(no.structuredContent.answer, null);
  assert.match(no.content[0].text, /doesn't answer that/);
});

test("search_products finds products with price and stock, and respects a price limit", async () => {
  const r = (await call("tools/call", { name: "search_products", arguments: { query: "espresso" } }))!.result as {
    structuredContent: { products: { title: string; price: string; in_stock: boolean }[] };
  };
  assert.equal(r.structuredContent.products[0].title, "House espresso");
  assert.equal(r.structuredContent.products[0].price, "£9.50");
  const cheap = (await call("tools/call", { name: "search_products", arguments: { max_price: 10 } }))!.result as {
    structuredContent: { products: { title: string }[] };
  };
  assert.deepEqual(cheap.structuredContent.products.map((p) => p.title), ["House espresso"]);
});

test("bad requests get JSON-RPC errors, not crashes", async () => {
  assert.equal((await call("tools/call", { name: "delete_everything" }))!.error?.code, -32602);
  assert.equal((await call("does/not/exist"))!.error?.code, -32601);
  assert.equal((await handleRpc(shop, pages, { method: "ping", id: 1 }))!.error?.code, -32600);
});
