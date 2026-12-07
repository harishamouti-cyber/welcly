/**
 * Each shop's MCP server (Model Context Protocol, Streamable HTTP, stateless JSON).
 * Specification referenced: MCP 2025-06-18 (https://modelcontextprotocol.io/specification/2025-06-18,
 * checked 2026-12-07). Also negotiates 2025-03-26 and 2024-11-05 for older clients.
 *
 * Strictly read-only and model-free: no AI model calls, no writes, no purchases. Every answer,
 * product lookup, stock check, policy quote and cart link comes only from the shop's own stored
 * pages and product catalog.
 */
import { answerQuestion } from "./answers";
import { findProducts } from "./catalog";
import { appUrl } from "./config";
import type { CatalogItem, CatalogVariant, SetupState, Shop, SourcePage } from "./types";

export const MCP_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
type Reply = { jsonrpc: "2.0"; id: string | number | null; result?: unknown; error?: { code: number; message: string } };

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false } as const;

const SOURCE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    url: { type: "string" },
    quote: { type: "string" },
  },
  required: ["title", "url", "quote"],
} as const;

const OPTION_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    in_stock: { type: ["boolean", "null"] },
    price: { type: ["string", "null"] },
  },
  required: ["id", "name", "in_stock", "price"],
} as const;

const PRODUCT_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    title: { type: "string" },
    price: { type: ["string", "null"] },
    in_stock: { type: ["boolean", "null"] },
    url: { type: "string" },
    image: { type: ["string", "null"] },
    options: { type: "array", items: OPTION_SCHEMA },
  },
  required: ["id", "title", "price", "in_stock", "url", "image", "options"],
} as const;

const FULL_PRODUCT_SCHEMA = {
  type: "object",
  properties: {
    ...PRODUCT_SCHEMA.properties,
    description: { type: ["string", "null"] },
    sold_out_options: { type: ["string", "null"] },
    last_checked: { type: ["string", "null"] },
  },
  required: [
    ...PRODUCT_SCHEMA.required,
    "description",
    "sold_out_options",
    "last_checked",
  ],
} as const;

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
    outputSchema: {
      type: "object",
      properties: {
        answer: { type: ["string", "null"] },
        unknown: { type: "boolean" },
        sources: { type: "array", items: SOURCE_SCHEMA },
        products: { type: "array", items: PRODUCT_SCHEMA },
      },
      required: ["answer", "unknown", "sources", "products"],
    },
    annotations: READ_ONLY,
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
    outputSchema: {
      type: "object",
      properties: {
        products: { type: "array", items: PRODUCT_SCHEMA },
      },
      required: ["products"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "get_product",
    title: "Get product details",
    description:
      "Get full details and options for one product by its product URL or product ID.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The product ID or variant ID from search_products." },
        url: { type: "string", description: "The product page URL (or path)." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        found: { type: "boolean" },
        product: { anyOf: [FULL_PRODUCT_SCHEMA, { type: "null" }] },
      },
      required: ["found", "product"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "check_stock",
    title: "Check stock status",
    description:
      "Check whether a product (and optional size/colour option) is in stock from the shop's stored product data, including the date it was last checked.",
    inputSchema: {
      type: "object",
      properties: {
        product: { type: "string", description: "Product name, ID, or URL." },
        option: { type: "string", description: "Optional variant/option name, e.g. 'Medium' or 'Navy / 10'." },
      },
      required: ["product"],
    },
    outputSchema: {
      type: "object",
      properties: {
        found: { type: "boolean" },
        product: { type: ["string", "null"] },
        url: { type: ["string", "null"] },
        option: { type: ["string", "null"] },
        option_found: { type: ["boolean", "null"] },
        in_stock: { type: ["boolean", "null"] },
        price: { type: ["string", "null"] },
        sold_out_options: { type: ["string", "null"] },
        last_checked: { type: ["string", "null"] },
      },
      required: [
        "found",
        "product",
        "url",
        "option",
        "option_found",
        "in_stock",
        "price",
        "sold_out_options",
        "last_checked",
      ],
    },
    annotations: READ_ONLY,
  },
  {
    name: "get_policies",
    title: "Get shop policies",
    description:
      "Get short verbatim quotes with source URLs for shipping, returns, and opening hours directly from the shop's pages. Says so when a policy is not on the site.",
    inputSchema: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          enum: ["all", "shipping", "returns", "hours"],
          description: "Which policy to look up (defaults to 'all').",
        },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        policies: {
          type: "array",
          items: {
            type: "object",
            properties: {
              topic: { type: "string", enum: ["shipping", "returns", "hours"] },
              found: { type: "boolean" },
              quote: { type: ["string", "null"] },
              sources: { type: "array", items: SOURCE_SCHEMA },
            },
            required: ["topic", "found", "quote", "sources"],
          },
        },
      },
      required: ["policies"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "cart_link",
    title: "Build Shopify cart link",
    description:
      "Build a public Shopify /cart/<variantId>:<qty> link for a product and option. It only returns a URL for the shopper to open; it buys nothing.",
    inputSchema: {
      type: "object",
      properties: {
        product: { type: "string", description: "Product name, ID, or URL." },
        option: { type: "string", description: "Optional variant/option name, e.g. 'Large'." },
        quantity: { type: "number", description: "Quantity from 1 to 10 (default 1)." },
      },
      required: ["product"],
    },
    outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean" },
        url: { type: ["string", "null"] },
        product: { type: ["string", "null"] },
        option: { type: ["string", "null"] },
        variant_id: { type: ["string", "null"] },
        quantity: { type: "number" },
        in_stock: { type: ["boolean", "null"] },
        note: { type: "string" },
      },
      required: ["ok", "url", "product", "option", "variant_id", "quantity", "in_stock", "note"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "shop_info",
    title: "Shop details",
    description: "The shop's name, website, chat link and how many products it lists.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        website: { type: "string" },
        chat: { type: "string" },
        products: { type: "number" },
        services: { type: "number" },
      },
      required: ["name", "website", "chat", "products", "services"],
    },
    annotations: READ_ONLY,
  },
] as const;

/** Validates the MCP-Protocol-Version HTTP header per MCP 2025-06-18 Streamable HTTP transport. */
export function validateProtocolHeader(header: string | null): { ok: true; version: string } | { ok: false; message: string } {
  if (!header) return { ok: true, version: MCP_VERSIONS[0] };
  const clean = header.trim();
  if ((MCP_VERSIONS as readonly string[]).includes(clean)) return { ok: true, version: clean };
  return {
    ok: false,
    message: `Unsupported MCP-Protocol-Version: ${clean}. Supported versions: ${MCP_VERSIONS.join(", ")}.`,
  };
}

/** Increments lightweight PII-free MCP call counters inside shop.setup (retains 14 UTC days). */
export function recordMcpCall(
  current: SetupState | undefined,
  tool: string,
  nowMs = Date.now(),
): SetupState {
  const setup: SetupState = { ...(current || {}) };
  const day = new Date(nowMs).toISOString().slice(0, 10);
  const cutoff = new Date(nowMs - 14 * 86400_000).toISOString().slice(0, 10);
  const byTool = { ...(setup.mcp_calls_by_tool || {}) };
  byTool[tool] = (byTool[tool] || 0) + 1;
  const byDay: Record<string, number> = {};
  for (const [k, v] of Object.entries(setup.mcp_calls_by_day || {})) {
    if (k >= cutoff && typeof v === "number" && v > 0) byDay[k] = v;
  }
  byDay[day] = (byDay[day] || 0) + 1;
  setup.mcp_calls_total = (setup.mcp_calls_total || 0) + 1;
  setup.mcp_calls_by_tool = byTool;
  setup.mcp_calls_by_day = byDay;
  return setup;
}

/** Total MCP tool calls in the last 7 UTC days (including today). */
export function mcpCallsThisWeek(setup: SetupState | undefined, nowMs = Date.now()): number {
  const byDay = setup?.mcp_calls_by_day;
  if (!byDay) return 0;
  const cutoff = new Date(nowMs - 6 * 86400_000).toISOString().slice(0, 10);
  let total = 0;
  for (const [day, count] of Object.entries(byDay)) {
    if (day >= cutoff && typeof count === "number" && count > 0) total += count;
  }
  return total;
}

const priceNumber = (c: CatalogItem) => Number(String(c.price_raw ?? c.price ?? "").replace(/[^0-9.]/g, "")) || 0;

/** A full address an AI tool can open (the sample shop's pages are relative to Welcly). */
function absolute(url: string, shop: Pick<Shop, "site_url">) {
  try {
    return new URL(url, url.startsWith("/") ? appUrl : shop.site_url).href;
  } catch {
    return url;
  }
}

function normalizeUrlKey(raw: string, shop: Pick<Shop, "site_url">): string {
  try {
    const u = new URL(raw.trim(), raw.trim().startsWith("/") ? shop.site_url : undefined);
    return `${u.hostname.toLowerCase()}${u.pathname.replace(/\/+$/, "").toLowerCase()}`;
  } catch {
    return raw.trim().replace(/\/+$/, "").toLowerCase();
  }
}

function productOut(c: CatalogItem, shop: Pick<Shop, "site_url">) {
  return {
    id: c.id,
    title: c.title,
    price: c.price,
    in_stock: c.available ?? null,
    url: absolute(c.url, shop),
    image: c.image ? absolute(c.image, shop) : null,
    options: (c.variants || []).map((v) => ({
      id: v.id,
      name: v.title,
      in_stock: v.available,
      price: v.price,
    })),
  };
}

function fullProductOut(c: CatalogItem, shop: Pick<Shop, "site_url" | "catalog_fetched_at">) {
  return {
    ...productOut(c, shop),
    description: c.description || null,
    sold_out_options: c.sold_out_options || null,
    last_checked: c.fetched_at || shop.catalog_fetched_at || null,
  };
}

function findProductByIdOrUrl(
  catalog: CatalogItem[],
  shop: Pick<Shop, "site_url">,
  id?: string,
  url?: string,
): CatalogItem | null {
  const cleanId = (id || "").trim().toLowerCase();
  if (cleanId) {
    const byId = catalog.find(
      (c) =>
        c.id.toLowerCase() === cleanId ||
        (c.variant_id || "").toLowerCase() === cleanId ||
        (c.variants || []).some((v) => v.id.toLowerCase() === cleanId),
    );
    if (byId) return byId;
  }
  const cleanUrl = (url || "").trim();
  if (cleanUrl) {
    const target = normalizeUrlKey(cleanUrl, shop);
    const byUrl = catalog.find(
      (c) =>
        normalizeUrlKey(c.url, shop) === target ||
        normalizeUrlKey(absolute(c.url, shop), shop) === target,
    );
    if (byUrl) return byUrl;
  }
  return null;
}

function findProductByRef(
  catalog: CatalogItem[],
  shop: Pick<Shop, "site_url">,
  ref: string,
): CatalogItem | null {
  const clean = ref.trim();
  if (!clean) return null;
  const exact = findProductByIdOrUrl(catalog, shop, clean, clean);
  if (exact) return exact;
  return findProducts(clean, catalog, 1).items[0] || null;
}

function matchVariant(variants: CatalogVariant[], option: string): CatalogVariant | null {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const target = norm(option);
  if (!target) return null;
  const exact = variants.find((v) => norm(v.title) === target);
  if (exact) return exact;
  const tokens = target.split(" ").filter(Boolean);
  return (
    variants.find((v) => {
      const vt = norm(v.title);
      return tokens.every((tok) => ` ${vt} `.includes(` ${tok} `));
    }) || null
  );
}

function cleanSources(
  raw: Array<{ title: string; url: string; quote: string }> | undefined,
  shop: Pick<Shop, "site_url">,
) {
  const seen = new Set<string>();
  return (raw || [])
    .filter((src) => !src.url.startsWith("welcly://"))
    .map((src) => ({
      title: src.title,
      url: absolute(src.url.split("#")[0], shop),
      quote: src.quote,
    }))
    .filter((src) => (seen.has(src.url) ? false : (seen.add(src.url), true)))
    .slice(0, 3);
}

function isShopifyShopOrItem(shop: Shop, item: CatalogItem): boolean {
  if (shop.shopify_domain) return true;
  if (/\.myshopify\.com\b/i.test(shop.site_url)) return true;
  const hasNumericVariant =
    (item.variant_id && /^\d+$/.test(item.variant_id)) ||
    (item.variants || []).some((v) => /^\d+$/.test(v.id));
  return Boolean(hasNumericVariant && /\/products\//i.test(item.url));
}

function text(t: string, structured?: unknown) {
  return {
    content: [{ type: "text", text: t }],
    ...(structured ? { structuredContent: structured } : {}),
    isError: false,
  };
}

const POLICY_QUERIES: Record<"shipping" | "returns" | "hours", string> = {
  shipping: "What are your shipping and delivery options, times and costs?",
  returns: "What is your return, refund and exchange policy?",
  hours: "What are your opening hours?",
};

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
    const sources = cleanSources(a.sources, shop);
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

  if (name === "get_product") {
    const id = String(args.id || "").trim().slice(0, 200);
    const url = String(args.url || "").trim().slice(0, 500);
    if (!id && !url) {
      return { content: [{ type: "text", text: "Please provide a product id or url." }], isError: true };
    }
    const found = findProductByIdOrUrl(catalog, shop, id, url);
    if (!found) {
      return text(`No product matching that id or URL was found on ${shop.name}'s website.`, {
        found: false,
        product: null,
      });
    }
    const out = fullProductOut(found, shop);
    const optLine = out.options.length
      ? ` Options: ${out.options.map((o) => `${o.name}${o.in_stock === false ? " (sold out)" : ""}`).join(", ")}.`
      : "";
    const body = `${out.title}${out.price ? `, ${out.price}` : ""}${out.in_stock === false ? " (sold out)" : out.in_stock === true ? " (in stock)" : ""}.${out.description ? ` ${out.description}` : ""}${optLine} Link: ${out.url}`;
    return text(body, { found: true, product: out });
  }

  if (name === "check_stock") {
    const ref = String(args.product || "").trim().slice(0, 300);
    if (!ref) return { content: [{ type: "text", text: "Please provide a product name, id, or URL." }], isError: true };
    const option = String(args.option || "").trim().slice(0, 80) || null;
    const item = findProductByRef(catalog, shop, ref);
    if (!item) {
      return text(`No product matching "${ref}" was found on ${shop.name}'s website.`, {
        found: false,
        product: null,
        url: null,
        option,
        option_found: null,
        in_stock: null,
        price: null,
        sold_out_options: null,
        last_checked: null,
      });
    }
    const lastChecked = item.fetched_at || shop.catalog_fetched_at || null;
    const checkedSuffix = lastChecked ? ` (last checked ${lastChecked.slice(0, 10)})` : "";
    const variants = item.variants || [];
    let inStock: boolean | null = item.available ?? null;
    let price: string | null = item.price;
    let matchedOption: string | null = option;
    let optionFound: boolean | null = null;

    if (option) {
      if (variants.length) {
        const v = matchVariant(variants, option);
        if (v) {
          optionFound = true;
          matchedOption = v.title;
          inStock = v.available;
          price = v.price || item.price;
        } else {
          optionFound = false;
          inStock = null;
          const names = variants.map((x) => x.title).join(", ");
          return text(
            `${item.title} does not list an option called "${option}". Listed options: ${names}.${checkedSuffix}`,
            {
              found: true,
              product: item.title,
              url: absolute(item.url, shop),
              option,
              option_found: false,
              in_stock: null,
              price: item.price,
              sold_out_options: item.sold_out_options || null,
              last_checked: lastChecked,
            },
          );
        }
      } else if (item.sold_out_options) {
        const soldOutList = item.sold_out_options.split(/,\s*/).map((s) => s.trim().toLowerCase());
        if (soldOutList.includes(option.toLowerCase())) {
          optionFound = true;
          inStock = false;
        } else {
          optionFound = null;
        }
      }
    }

    const status =
      inStock === true
        ? "in stock"
        : inStock === false
          ? "out of stock"
          : "stock status is not listed on the website";
    const body = `${item.title}${matchedOption ? ` (${matchedOption})` : ""}: ${status}${price ? `, ${price}` : ""}${checkedSuffix}.`;
    return text(body, {
      found: true,
      product: item.title,
      url: absolute(item.url, shop),
      option: matchedOption,
      option_found: optionFound,
      in_stock: inStock,
      price,
      sold_out_options: item.sold_out_options || null,
      last_checked: lastChecked,
    });
  }

  if (name === "get_policies") {
    const rawTopic = String(args.topic || "all").trim().toLowerCase();
    const topics: Array<"shipping" | "returns" | "hours"> =
      rawTopic === "shipping" || rawTopic === "returns" || rawTopic === "hours"
        ? [rawTopic]
        : ["shipping", "returns", "hours"];
    const pages = await loadPages();
    const policies = await Promise.all(
      topics.map(async (topic) => {
        const a = await answerQuestion(shop, pages, POLICY_QUERIES[topic], { searchOnly: true });
        const sources = cleanSources(a.sources, shop);
        const found = !a.unknown && Boolean(a.content);
        return {
          topic,
          found,
          quote: found ? a.content : null,
          sources: found ? sources : [],
        };
      }),
    );
    const lines = policies.map((p) => {
      if (!p.found) return `${p.topic}: ${shop.name}'s website doesn't list ${p.topic} details.`;
      const src = p.sources.length ? ` (${p.sources.map((s) => s.url).join(", ")})` : "";
      return `${p.topic}: ${p.quote}${src}`;
    });
    return text(lines.join("\n\n"), { policies });
  }

  if (name === "cart_link") {
    const ref = String(args.product || "").trim().slice(0, 300);
    if (!ref) return { content: [{ type: "text", text: "Please provide a product name, id, or URL." }], isError: true };
    const option = String(args.option || "").trim().slice(0, 80) || null;
    const quantity = Math.min(10, Math.max(1, Math.round(Number(args.quantity) || 1)));
    const item = findProductByRef(catalog, shop, ref);
    if (!item) {
      const note = `No product matching "${ref}" was found on ${shop.name}'s website.`;
      return text(note, {
        ok: false,
        url: null,
        product: null,
        option,
        variant_id: null,
        quantity,
        in_stock: null,
        note,
      });
    }
    if (!isShopifyShopOrItem(shop, item)) {
      const note = `Direct cart links are only available for Shopify stores with a numeric variant ID. Open the product page instead: ${absolute(item.url, shop)}`;
      return text(note, {
        ok: false,
        url: null,
        product: item.title,
        option,
        variant_id: null,
        quantity,
        in_stock: item.available ?? null,
        note,
      });
    }
    const variants = item.variants || [];
    let variantId: string | null = item.variant_id && /^\d+$/.test(item.variant_id) ? item.variant_id : null;
    let chosenOption: string | null = option;
    let inStock: boolean | null = item.available ?? null;
    if (option && variants.length) {
      const matched = matchVariant(variants, option);
      if (!matched) {
        const note = `${item.title} does not list an option called "${option}". Listed options: ${variants.map((v) => v.title).join(", ")}.`;
        return text(note, {
          ok: false,
          url: null,
          product: item.title,
          option,
          variant_id: null,
          quantity,
          in_stock: null,
          note,
        });
      }
      variantId = /^\d+$/.test(matched.id) ? matched.id : null;
      chosenOption = matched.title;
      inStock = matched.available;
    } else if (!variantId && variants.length) {
      const pick = variants.find((v) => v.available !== false && /^\d+$/.test(v.id)) || variants.find((v) => /^\d+$/.test(v.id));
      if (pick) {
        variantId = pick.id;
        chosenOption = pick.title;
        inStock = pick.available;
      }
    }
    if (!variantId) {
      const note = `No Shopify variant ID is stored for ${item.title}. Open the product page instead: ${absolute(item.url, shop)}`;
      return text(note, {
        ok: false,
        url: null,
        product: item.title,
        option: chosenOption,
        variant_id: null,
        quantity,
        in_stock: inStock,
        note,
      });
    }
    const origin = new URL(absolute(item.url, shop)).origin;
    const link = `${origin}/cart/${variantId}:${quantity}`;
    const note =
      inStock === false
        ? `Public cart link for ${item.title}${chosenOption ? ` (${chosenOption})` : ""} — note that this option is currently marked sold out. Opening the link opens the shop's cart; nothing is purchased automatically.`
        : `Public cart link for ${item.title}${chosenOption ? ` (${chosenOption})` : ""}. Opening the link opens the shop's cart; nothing is purchased automatically.`;
    return text(`${note}\n${link}`, {
      ok: true,
      url: link,
      product: item.title,
      option: chosenOption,
      variant_id: variantId,
      quantity,
      in_stock: inStock,
      note,
    });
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
export async function handleRpc(
  shop: Shop,
  loadPages: () => Promise<SourcePage[]>,
  msg: Rpc,
  opts?: { onToolCall?: (toolName: string) => void },
): Promise<Reply | null> {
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
        serverInfo: { name: `welcly-${shop.slug}`, title: `${shop.name} (Welcly)`, version: "1.1.0" },
        instructions: `Answers about ${shop.name} come only from its own website (${shop.site_url}). Use ask_shop for questions, search_products or get_product for products, check_stock for availability, get_policies for shipping/returns/hours, and cart_link for Shopify cart URLs. If the website doesn't answer, tell the shopper to contact the shop; don't guess.`,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: MCP_TOOLS });
    case "tools/call": {
      if (!msg.params || typeof msg.params !== "object") return fail(-32602, "Invalid params");
      const name = String(msg.params.name || "");
      const rawArgs = msg.params.arguments;
      if (rawArgs !== undefined && (typeof rawArgs !== "object" || rawArgs === null || Array.isArray(rawArgs))) {
        return fail(-32602, "Tool arguments must be an object.");
      }
      const args = (rawArgs as Record<string, unknown>) || {};
      const result = await callTool(shop, loadPages, name, args);
      if (!result) return fail(-32602, `Unknown tool: ${name}`);
      opts?.onToolCall?.(name);
      return ok(result);
    }
    case "resources/list":
      return ok({ resources: [] });
    case "prompts/list":
      return ok({ prompts: [] });
    default:
      return isNotification ? null : fail(-32601, `Method not found: ${msg.method}`);
  }
}
