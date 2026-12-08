import test from "node:test";
import assert from "node:assert/strict";
import {
  handleRpc,
  MCP_TOOLS,
  mcpCallsThisWeek,
  recordMcpCall,
  validateProtocolHeader,
} from "../src/lib/mcp";
import { demoPages, demoShop } from "../src/lib/demo";

const shop = {
  ...demoShop,
  shopify_domain: "northbank.myshopify.com",
  catalog_fetched_at: "2026-12-06T12:00:00.000Z",
  catalog: [
    {
      id: "prod-espresso",
      kind: "product",
      title: "House espresso",
      url: "https://northbank.example/products/espresso",
      image: "https://northbank.example/espresso.jpg",
      price: "£9.50",
      price_raw: "9.50",
      variant: "250g · 1kg",
      description: "Chocolate and toasted hazelnut.",
      fetched_at: "2026-12-06T12:00:00.000Z",
      available: true,
      variant_id: "44001",
      variants: [
        { id: "44001", title: "250g / Whole bean", available: true, price: "£9.50" },
        { id: "44002", title: "1kg / Whole bean", available: false, price: "£32.00" },
      ],
    },
    {
      id: "prod-mug",
      kind: "product",
      title: "Enamel mug",
      url: "https://northbank.example/products/mug",
      image: null,
      price: "£14.00",
      price_raw: "14.00",
      variant: null,
      description: "White enamel.",
      fetched_at: "2026-12-06T12:00:00.000Z",
      available: false,
    },
  ],
} as never;

const nonShopifyShop = {
  ...demoShop,
  site_url: "https://plain-shop.example",
  catalog: [
    {
      id: "plain-1",
      kind: "product",
      title: "Ceramic pitcher",
      url: "https://plain-shop.example/items/pitcher",
      image: null,
      price: "$28.00",
      price_raw: "28.00",
      variant: null,
      description: "Hand thrown.",
      fetched_at: "2026-12-06T00:00:00.000Z",
      available: true,
    },
  ],
} as never;

const pages = async () => demoPages;
const call = (
  method: string,
  params?: Record<string, unknown>,
  id: number | undefined = 1,
  targetShop = shop,
) =>
  handleRpc(targetShop, pages, {
    jsonrpc: "2.0",
    ...(id === undefined ? {} : { id }),
    method,
    params,
  });

test("MCP 2025-06-18 handshake and MCP-Protocol-Version header validation", async () => {
  const r = (await call("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "test" },
  }))!;
  const result = r.result as {
    protocolVersion: string;
    capabilities: { tools: object };
    serverInfo: { name: string };
  };
  assert.equal(result.protocolVersion, "2025-03-26");
  assert.ok(result.capabilities.tools);
  assert.match(result.serverInfo.name, /^welcly-/);

  const unknownVersion = (await call("initialize", { protocolVersion: "1999-01-01" }))!.result as {
    protocolVersion: string;
  };
  assert.equal(unknownVersion.protocolVersion, "2025-06-18");
  assert.equal(await call("notifications/initialized", undefined, undefined), null);

  assert.deepEqual(validateProtocolHeader(null), { ok: true, version: "2025-06-18" });
  assert.deepEqual(validateProtocolHeader("2025-06-18"), { ok: true, version: "2025-06-18" });
  assert.deepEqual(validateProtocolHeader("2025-03-26"), { ok: true, version: "2025-03-26" });
  const badHeader = validateProtocolHeader("1999-01-01");
  assert.equal(badHeader.ok, false);
});

test("lists all 7 read-only tools, each with a valid object outputSchema", async () => {
  const r = (await call("tools/list"))!.result as { tools: typeof MCP_TOOLS };
  assert.deepEqual(
    r.tools.map((t) => t.name),
    [
      "ask_shop",
      "search_products",
      "get_product",
      "check_stock",
      "get_policies",
      "cart_link",
      "shop_info",
    ],
  );
  assert.ok(r.tools.every((t) => t.annotations.readOnlyHint === true));
  assert.ok(r.tools.every((t) => t.annotations.destructiveHint === false));
  assert.ok(r.tools.every((t) => t.outputSchema && t.outputSchema.type === "object"));
});

test("ask_shop answers from pages with sources and declines when not on pages", async () => {
  const yes = (await call("tools/call", {
    name: "ask_shop",
    arguments: { question: "Do you ship to Canada?" },
  }))!.result as {
    content: { text: string }[];
    structuredContent: { unknown: boolean; sources: { url: string }[] };
  };
  assert.equal(yes.structuredContent.unknown, false);
  assert.match(yes.content[0].text, /Canada/);
  assert.ok(yes.structuredContent.sources[0].url.startsWith("http"));

  const no = (await call("tools/call", {
    name: "ask_shop",
    arguments: { question: "Do you sell plane tickets?" },
  }))!.result as {
    content: { text: string }[];
    structuredContent: { unknown: boolean; answer: string | null };
  };
  assert.equal(no.structuredContent.unknown, true);
  assert.equal(no.structuredContent.answer, null);
  assert.match(no.content[0].text, /doesn't answer that/);
});

test("search_products finds products and respects price limits", async () => {
  const r = (await call("tools/call", {
    name: "search_products",
    arguments: { query: "espresso" },
  }))!.result as {
    structuredContent: { products: { id: string; title: string; price: string; in_stock: boolean }[] };
  };
  assert.equal(r.structuredContent.products[0].id, "prod-espresso");
  assert.equal(r.structuredContent.products[0].title, "House espresso");
  assert.equal(r.structuredContent.products[0].price, "£9.50");

  const cheap = (await call("tools/call", {
    name: "search_products",
    arguments: { max_price: 10 },
  }))!.result as {
    structuredContent: { products: { title: string }[] };
  };
  assert.deepEqual(
    cheap.structuredContent.products.map((p) => p.title),
    ["House espresso"],
  );
});

test("get_product looks up by id or URL and handles unknown products honestly", async () => {
  const byId = (await call("tools/call", {
    name: "get_product",
    arguments: { id: "prod-espresso" },
  }))!.result as {
    structuredContent: {
      found: boolean;
      product: { title: string; description: string; options: { name: string }[]; last_checked: string };
    };
  };
  assert.equal(byId.structuredContent.found, true);
  assert.equal(byId.structuredContent.product.title, "House espresso");
  assert.equal(byId.structuredContent.product.options.length, 2);
  assert.equal(byId.structuredContent.product.last_checked, "2026-12-06T12:00:00.000Z");

  const byUrl = (await call("tools/call", {
    name: "get_product",
    arguments: { url: "https://northbank.example/products/mug/" },
  }))!.result as { structuredContent: { found: boolean; product: { title: string } } };
  assert.equal(byUrl.structuredContent.found, true);
  assert.equal(byUrl.structuredContent.product.title, "Enamel mug");

  const missing = (await call("tools/call", {
    name: "get_product",
    arguments: { id: "does-not-exist" },
  }))!.result as { structuredContent: { found: boolean; product: null } };
  assert.equal(missing.structuredContent.found, false);
  assert.equal(missing.structuredContent.product, null);
});

test("check_stock reports stored availability with last_checked date and handles unknown options/products", async () => {
  const inStock = (await call("tools/call", {
    name: "check_stock",
    arguments: { product: "House espresso", option: "250g / Whole bean" },
  }))!.result as {
    content: { text: string }[];
    structuredContent: { found: boolean; in_stock: boolean; option_found: boolean; last_checked: string };
  };
  assert.equal(inStock.structuredContent.found, true);
  assert.equal(inStock.structuredContent.option_found, true);
  assert.equal(inStock.structuredContent.in_stock, true);
  assert.equal(inStock.structuredContent.last_checked, "2026-12-06T12:00:00.000Z");
  assert.match(inStock.content[0].text, /2026-12-06/);

  const soldOut = (await call("tools/call", {
    name: "check_stock",
    arguments: { product: "House espresso", option: "1kg" },
  }))!.result as { structuredContent: { in_stock: boolean; option_found: boolean } };
  assert.equal(soldOut.structuredContent.option_found, true);
  assert.equal(soldOut.structuredContent.in_stock, false);

  const badOpt = (await call("tools/call", {
    name: "check_stock",
    arguments: { product: "House espresso", option: "5kg" },
  }))!.result as { structuredContent: { found: boolean; option_found: boolean; in_stock: null } };
  assert.equal(badOpt.structuredContent.found, true);
  assert.equal(badOpt.structuredContent.option_found, false);
  assert.equal(badOpt.structuredContent.in_stock, null);

  const unknownProd = (await call("tools/call", {
    name: "check_stock",
    arguments: { product: "Flying carpet" },
  }))!.result as { structuredContent: { found: boolean; in_stock: null } };
  assert.equal(unknownProd.structuredContent.found, false);
  assert.equal(unknownProd.structuredContent.in_stock, null);
});

test("get_policies returns verbatim page quotes with source URLs and declines missing policies", async () => {
  const res = (await call("tools/call", {
    name: "get_policies",
    arguments: { topic: "all" },
  }))!.result as {
    structuredContent: {
      policies: Array<{ topic: string; found: boolean; quote: string | null; sources: { url: string }[] }>;
    };
  };
  assert.equal(res.structuredContent.policies.length, 3);
  const shipping = res.structuredContent.policies.find((p) => p.topic === "shipping")!;
  assert.equal(shipping.found, true);
  assert.ok(shipping.quote && shipping.quote.length > 0);
  assert.ok(shipping.sources[0].url.startsWith("http"));

  const emptyShopPages = async () => [];
  const none = (await handleRpc(shop, emptyShopPages, {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "get_policies", arguments: { topic: "returns" } },
  }))!.result as { structuredContent: { policies: Array<{ found: boolean; quote: null }> } };
  assert.equal(none.structuredContent.policies[0].found, false);
  assert.equal(none.structuredContent.policies[0].quote, null);
});

test("cart_link builds a public Shopify /cart/<variantId>:<qty> URL and refuses non-Shopify or unknown products", async () => {
  const ok = (await call("tools/call", {
    name: "cart_link",
    arguments: { product: "House espresso", option: "250g", quantity: 2 },
  }))!.result as {
    structuredContent: { ok: boolean; url: string; variant_id: string; quantity: number };
  };
  assert.equal(ok.structuredContent.ok, true);
  assert.equal(ok.structuredContent.variant_id, "44001");
  assert.equal(ok.structuredContent.quantity, 2);
  assert.equal(ok.structuredContent.url, "https://northbank.example/cart/44001:2");

  const nonShopify = (await call(
    "tools/call",
    { name: "cart_link", arguments: { product: "Ceramic pitcher" } },
    1,
    nonShopifyShop,
  ))!.result as { structuredContent: { ok: boolean; url: null } };
  assert.equal(nonShopify.structuredContent.ok, false);
  assert.equal(nonShopify.structuredContent.url, null);

  const unknown = (await call("tools/call", {
    name: "cart_link",
    arguments: { product: "Nonexistent widget" },
  }))!.result as { structuredContent: { ok: boolean; url: null } };
  assert.equal(unknown.structuredContent.ok, false);
  assert.equal(unknown.structuredContent.url, null);
});

test("recordMcpCall and mcpCallsThisWeek count calls per tool and 7-day window", () => {
  const now = Date.parse("2026-12-07T12:00:00.000Z");
  const tenDaysAgo = now - 10 * 86400_000;
  let setup = recordMcpCall(undefined, "ask_shop", tenDaysAgo);
  setup = recordMcpCall(setup, "ask_shop", now);
  setup = recordMcpCall(setup, "check_stock", now);
  assert.equal(setup.mcp_calls_total, 3);
  assert.equal(setup.mcp_calls_by_tool?.ask_shop, 2);
  assert.equal(setup.mcp_calls_by_tool?.check_stock, 1);
  assert.equal(mcpCallsThisWeek(setup, now), 2);
});

test("bad requests get JSON-RPC errors, not crashes", async () => {
  assert.equal((await call("tools/call", { name: "delete_everything" }))!.error?.code, -32602);
  assert.equal((await call("tools/call", { name: "ask_shop", arguments: ["bad"] }))!.error?.code, -32602);
  assert.equal((await call("does/not/exist"))!.error?.code, -32601);
  assert.equal((await handleRpc(shop, pages, { method: "ping", id: 1 }))!.error?.code, -32600);
});
