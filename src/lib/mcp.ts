/**
 * Each shop's MCP server (Model Context Protocol, Streamable HTTP, stateless JSON). AI tools
 * such as ChatGPT and Claude connect to /api/shops/<slug>/mcp and can ask the shop a question,
 * search its products, or read its basics. Everything comes from the shop's own pages and
 * product data, through the same grounded search the chatbot uses, without a model call: so
 * it answers in milliseconds, costs nothing, and never invents a fact.
 */
import { answerQuestion } from "./answers";
import { findProducts } from "./catalog";
import { appUrl } from "./config";
import type { CatalogItem, Shop, SourcePage } from "./types";

export const MCP_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
type Reply = { jsonrpc: "2.0"; id: string | number | null; result?: unknown; error?: { code: number; message: string } };

export const MCP_TOOLS = [
  {
    name: "ask_shop",
    title: "Ask the shop",
    description:
      "Ask this shop a question (delivery, returns, opening hours, sizes, services, policies). The answer comes only from the shop's own website, with the page it came from. If the pages don't say, it says so instead of guessing.",
    inputSchema: {
      type: "object",
      properties: { question: { type: "string", description: "The shopper's question, in plain words." } },
      required: ["question"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "search_products",
    title: "Search products",
    description:
      "Find products this shop sells, with price, stock, link, photo and the options a shopper can pick (sizes, colours). Leave the query empty to list products.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What the shopper wants, e.g. 'denim jacket' or 'gift under 30'." },
        max_price: { type: "number", description: "Only products at or under this price." },
        limit: { type: "number", description: "How many to return (1 to 10, default 5)." },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "shop_info",
    title: "Shop details",
    description: "The shop's name, website, chat link and how many products it lists.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
] as const;

const priceNumber = (c: CatalogItem) => Number(String(c.price_raw ?? c.price ?? "").replace(/[^0-9.]/g, "")) || 0;

/** A full address an AI tool can open (the sample shop's pages are relative to Welcly). */
function absolute(url: string, shop: Pick<Shop, "site_url">) {
  try {
    return new URL(url, url.startsWith("/") ? appUrl : shop.site_url).href;
  } catch {
    return url;
  }
}

function productOut(c: CatalogItem, shop: Pick<Shop, "site_url">) {
  return {
    title: c.title,
    price: c.price,
    in_stock: c.available ?? null,
    url: absolute(c.url, shop),
    image: c.image,
    options: (c.variants || []).map((v) => ({ name: v.title, in_stock: v.available, price: v.price })),
  };
}

function text(t: string, structured?: unknown) {
  return { content: [{ type: "text", text: t }], ...(structured ? { structuredContent: structured } : {}), isError: false };
}

export async function callTool(
  shop: Shop,
  loadPages: () => Promise<SourcePage[]>,
  name: string,
  args: Record<string, unknown>,
) {
  const catalog = (shop.catalog || []).filter((c) => c.kind === "product" || c.kind === "service");
  if (name === "ask_shop") {
    const question = String(args.question || "").trim().slice(0, 500);
    if (!question) return { content: [{ type: "text", text: "Please include a question." }], isError: true };
    const a = await answerQuestion(shop, await loadPages(), question, { searchOnly: true });
    // Full addresses an AI tool can open; the owner's own notes (welcly://) have no page to link.
    const seen = new Set<string>();
    const sources = (a.sources || [])
      .filter((src) => !src.url.startsWith("welcly://"))
      .map((src) => {
        let url = src.url.split("#")[0];
        url = absolute(url, shop);
        return { title: src.title, url, quote: src.quote };
      })
      .filter((src) => (seen.has(src.url) ? false : (seen.add(src.url), true)))
      .slice(0, 3);
    const unknown = Boolean(a.unknown);
    const body = unknown
      ? `${shop.name}'s website doesn't answer that. The shop can be asked directly at ${shop.site_url}.`
      : `${a.content}${sources.length ? `\n\nSource: ${sources.map((s) => `${s.title} (${s.url})`).join("; ")}` : ""}`;
    return text(body, {
      answer: unknown ? null : a.content,
      unknown,
      sources,
      products: (a.cards || []).slice(0, 3).map((c) => productOut(c, shop)),
    });
  }
  if (name === "search_products") {
    const query = String(args.query || "").trim().slice(0, 200);
    const limit = Math.min(10, Math.max(1, Math.round(Number(args.limit) || 5)));
    const max = Number(args.max_price);
    const maxPrice = Number.isFinite(max) && max > 0 ? max : undefined;
    let items = query
      ? findProducts(query, catalog, limit, maxPrice ? { maxPrice } : undefined).items
      : catalog
          .filter((c) => !maxPrice || (priceNumber(c) > 0 && priceNumber(c) <= maxPrice))
          .slice(0, limit);
    items = items.slice(0, limit);
    const out = items.map((c) => productOut(c, shop));
    const body = out.length
      ? out.map((p) => `- ${p.title}${p.price ? `, ${p.price}` : ""}${p.in_stock === false ? " (sold out)" : ""}: ${p.url}`).join("\n")
      : `No product on ${shop.name}'s website matches that.`;
    return text(body, { products: out });
  }
  if (name === "shop_info") {
    const info = {
      name: shop.name,
      website: shop.site_url,
      chat: `${appUrl}/a/${shop.slug}`,
      products: catalog.filter((c) => c.kind === "product").length,
      services: catalog.filter((c) => c.kind === "service").length,
    };
    return text(
      `${info.name}, ${info.website}. Chat with the shop: ${info.chat}. ${info.products} products listed.`,
      info,
    );
  }
  return null;
}

/** Handles one JSON-RPC message; null for notifications (no reply). */
export async function handleRpc(shop: Shop, loadPages: () => Promise<SourcePage[]>, msg: Rpc): Promise<Reply | null> {
  const id = msg.id ?? null;
  const isNotification = msg.id === undefined;
  const ok = (result: unknown): Reply => ({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string): Reply => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return isNotification ? null : fail(-32600, "Invalid request");
  if (msg.method.startsWith("notifications/")) return null;
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion || "");
      const protocolVersion = (MCP_VERSIONS as readonly string[]).includes(asked) ? asked : MCP_VERSIONS[0];
      return ok({
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: `welcly-${shop.slug}`, title: `${shop.name} (Welcly)`, version: "1.0.0" },
        instructions: `Answers about ${shop.name} come only from its own website (${shop.site_url}). Use ask_shop for questions and search_products for products. If ask_shop says the website doesn't answer, tell the shopper to contact the shop; don't guess.`,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: MCP_TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name || "");
      const args = (msg.params?.arguments as Record<string, unknown>) || {};
      const result = await callTool(shop, loadPages, name, args);
      return result ? ok(result) : fail(-32602, `Unknown tool: ${name}`);
    }
    case "resources/list":
      return ok({ resources: [] });
    case "prompts/list":
      return ok({ prompts: [] });
    default:
      return isNotification ? null : fail(-32601, `Method not found: ${msg.method}`);
  }
}
