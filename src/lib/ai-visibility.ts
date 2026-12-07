/**
 * "Can ChatGPT find your shop?": verifiable AI-shopping readiness checks, an llms.txt summary,
 * and product feeds built strictly from the shop's own public pages and product data.
 *
 * Product feed specifications referenced (checked 2026-12-07):
 * - OpenAI Product Feed Spec (Agentic Commerce Protocol / ChatGPT Shopping):
 *   https://developers.openai.com/commerce/specs/feed
 * - Google Merchant Center Product Data Specification & RSS 2.0 XML (xmlns:g="http://base.google.com/ns/1.0"):
 *   https://support.google.com/merchants/answer/7052112
 *
 * Nothing is invented: every field comes from stored pages or product data. Items missing
 * spec-required fields (id, title, description, absolute link, absolute image_link, price with
 * ISO 4217 currency, or known stock availability) are omitted rather than guessed.
 */
import { createHash } from "node:crypto";
import { inferCurrencyFromPrice, resolveProductImage } from "./catalog";
import { pageKind } from "./page-kinds";
import type { CatalogItem, Shop, SourcePage } from "./types";

export const AI_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Google-Extended",
  "ClaudeBot",
] as const;

/** Bots a robots.txt blocks from the whole site or from /products. */
export function blockedBots(robots: string): string[] {
  const groups: Array<{ agents: string[]; rules: Array<{ key: "allow" | "disallow"; value: string }> }> = [];
  let current: { agents: string[]; rules: Array<{ key: "allow" | "disallow"; value: string }> } | null = null;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^(user-agent|disallow|allow)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if (current && (key === "allow" || key === "disallow")) {
      current.rules.push({ key, value });
    }
  }
  const blocksCatalog = (g: { rules: Array<{ key: "allow" | "disallow"; value: string }> }) => {
    const disallowsRoot = g.rules.some((r) => r.key === "disallow" && r.value === "/");
    const allowsRoot = g.rules.some((r) => r.key === "allow" && r.value === "/");
    if (disallowsRoot && !allowsRoot) return true;
    const disallowsProducts = g.rules.some(
      (r) => r.key === "disallow" && /^\/products\/?$/i.test(r.value),
    );
    const allowsProducts = g.rules.some(
      (r) => r.key === "allow" && (r.value === "/" || /^\/products\/?$/i.test(r.value)),
    );
    return disallowsProducts && !allowsProducts;
  };
  return AI_BOTS.filter((bot) => {
    const own = groups.find((g) => g.agents.includes(bot.toLowerCase()));
    const group = own || groups.find((g) => g.agents.includes("*"));
    return group ? blocksCatalog(group) : false;
  });
}

/** Extracts Sitemap URLs listed in robots.txt (same host, http/https only). */
export function sitemapUrlsFromRobots(robots: string | null, origin: string): string[] {
  const out: string[] = [];
  let originHost = "";
  try {
    originHost = new URL(origin).hostname.toLowerCase();
  } catch {
    return out;
  }
  if (robots) {
    for (const raw of robots.split(/\r?\n/)) {
      const m = raw.replace(/#.*/, "").trim().match(/^sitemap\s*:\s*(.+)$/i);
      if (!m) continue;
      try {
        const u = new URL(m[1].trim(), origin);
        if (
          (u.protocol === "https:" || u.protocol === "http:") &&
          u.hostname.toLowerCase() === originHost &&
          !out.includes(u.href)
        ) {
          out.push(u.href);
        }
      } catch {
        /* ignore malformed sitemap line */
      }
    }
  }
  const fallback = new URL("/sitemap.xml", origin).href;
  if (!out.includes(fallback)) out.push(fallback);
  return out;
}

/** True when the body looks like a real XML sitemap (<urlset> or <sitemapindex>). */
export function hasValidSitemap(xml: string | null | undefined): boolean {
  if (!xml) return false;
  return /<(?:[a-z0-9_-]+:)?(?:urlset|sitemapindex)\b/i.test(xml);
}

/** True when HTML contains Schema.org Product or ProductGroup JSON-LD. */
export function hasProductJsonLd(html: string | null | undefined): boolean {
  if (!html) return false;
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]) as unknown;
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length) {
        const node = queue.shift();
        if (!node || typeof node !== "object") continue;
        const rec = node as Record<string, unknown>;
        const t = rec["@type"];
        const types = Array.isArray(t) ? t.map(String) : t ? [String(t)] : [];
        if (types.some((x) => /^(?:https?:\/\/schema\.org\/)?product(?:group)?$/i.test(x.trim()))) {
          return true;
        }
        if (Array.isArray(rec["@graph"])) queue.push(...rec["@graph"]);
      }
    } catch {
      /* ignore invalid JSON-LD block */
    }
  }
  return false;
}

export type VisibilityCheck = { id: string; label: string; ok: boolean; fix: string };

export function visibilityChecks(input: {
  catalog: CatalogItem[];
  pages: SourcePage[];
  robots: string | null;
  hasLlmsTxt: boolean;
  hasSitemap?: boolean;
  hasProductJsonLd?: boolean;
}): { score: number; passed: number; total: number; checks: VisibilityCheck[] } {
  const products = input.catalog.filter((c) => c.kind === "product");
  const withPrice = products.filter((c) => Boolean(c.price)).length;
  const withImage = products.filter((c) => Boolean(c.image)).length;
  const withStock = products.filter((c) => typeof c.available === "boolean").length;
  const share = (count: number) => (products.length ? count / products.length : 0);
  const hasPolicy = (re: RegExp) =>
    input.pages.some((p) => pageKind(p.url, p.title) === "policies" && re.test(`${p.url} ${p.title}`));
  const blocked = input.robots ? blockedBots(input.robots) : [];
  const jsonLdOk =
    input.hasProductJsonLd !== undefined
      ? input.hasProductJsonLd
      : products.some((c) => c.structured === true);
  const sitemapOk = input.hasSitemap === true;

  const checks: VisibilityCheck[] = [
    {
      id: "products",
      label: products.length
        ? `${withPrice} of ${products.length} products have prices`
        : "No products with prices found",
      ok: products.length > 0 && share(withPrice) >= 0.8,
      fix: "Show each product’s price as text on its product page, then re-read your site.",
    },
    {
      id: "images",
      label: products.length
        ? `${withImage} of ${products.length} products have photos`
        : "No product photos found",
      ok: products.length > 0 && share(withImage) >= 0.8,
      fix: "Add a main product photo (not a placeholder or icon) to every product page.",
    },
    {
      id: "stock",
      label: products.length
        ? `${withStock} of ${products.length} products publish stock status`
        : "No stock status found",
      ok: products.length > 0 && share(withStock) >= 0.8,
      fix: "Shopify and WooCommerce publish stock automatically. On other platforms, add Schema.org availability or show “In stock” or “Sold out” on each product page.",
    },
    {
      id: "json_ld",
      label: jsonLdOk
        ? "Product structured data (JSON-LD) found on product pages"
        : "No Product JSON-LD found on product pages",
      ok: jsonLdOk,
      fix: "Add Schema.org Product JSON-LD with price, currency, availability and image to your product pages. Most Shopify and WooCommerce themes include this automatically.",
    },
    {
      id: "shipping",
      label: "Shipping or delivery page",
      ok: hasPolicy(/ship|deliver/i),
      fix: "Add a public page that says where you ship, how long it takes and what it costs.",
    },
    {
      id: "returns",
      label: "Returns or refund page",
      ok: hasPolicy(/return|refund|exchange/i),
      fix: "Add a public returns page with the time limit and how to send something back.",
    },
    {
      id: "robots",
      label:
        input.robots === null
          ? "Couldn’t read robots.txt"
          : blocked.length
            ? `Your robots.txt blocks ${blocked.join(", ")}`
            : "robots.txt allows GPTBot, OAI-SearchBot, PerplexityBot and Google-Extended",
      ok: input.robots !== null && blocked.length === 0,
      fix:
        input.robots === null
          ? "We couldn’t read your robots.txt. Check that yoursite/robots.txt opens publicly."
          : `Remove the “Disallow: /” or “Disallow: /products” rule for ${blocked.join(", ")} in robots.txt (in your platform’s SEO settings).`,
    },
    {
      id: "sitemap",
      label: sitemapOk ? "sitemap.xml is published" : "No sitemap.xml found",
      ok: sitemapOk,
      fix: "Publish an XML sitemap at yoursite/sitemap.xml and list it in robots.txt so AI search crawlers can discover all your pages.",
    },
    {
      id: "llms",
      label: "llms.txt summary on your site",
      ok: input.hasLlmsTxt,
      fix: "Download the llms.txt below and upload it to your site’s root folder as /llms.txt.",
    },
  ];
  const passed = checks.filter((c) => c.ok).length;
  const total = checks.length;
  const score = total ? Math.round((passed / total) * 100) : 0;
  return { score, passed, total, checks };
}

const line = (s: string | null | undefined, n = 300) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);

function absoluteHttpUrl(raw: string | null | undefined, base: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /^(?:data|blob|javascript|mailto|tel):/i.test(trimmed)) return null;
  try {
    const resolved = new URL(trimmed, base);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return null;
    return resolved.href;
  } catch {
    return null;
  }
}

export function llmsTxt(
  shop: Pick<Shop, "name" | "site_url">,
  pages: SourcePage[],
  catalog: CatalogItem[],
) {
  const linkOf = (u: string) => absoluteHttpUrl(u, shop.site_url) || u;
  const policies = pages.filter((p) => pageKind(p.url, p.title) === "policies").slice(0, 15);
  const other = pages.filter((p) => pageKind(p.url, p.title) === "pages").slice(0, 20);
  const products = catalog.filter((c) => c.kind === "product").slice(0, 100);
  const about = other.find((p) => /about|story|who we are/i.test(`${p.url} ${p.title}`)) || pages[0];
  const out = [`# ${line(shop.name, 120)}`, ""];
  if (about) out.push(`> ${line(about.text, 280)}`, "");
  out.push(`Website: ${shop.site_url}`, "");
  if (policies.length)
    out.push("## Policies", ...policies.map((p) => `- [${line(p.title, 100)}](${linkOf(p.url)})`), "");
  if (products.length)
    out.push(
      "## Products",
      ...products.map(
        (c) =>
          `- [${line(c.title, 120)}](${linkOf(c.url)})${c.price ? `: ${line(c.price, 40)}` : ""}${c.available === false ? " (sold out)" : ""}`,
      ),
      "",
    );
  if (other.length)
    out.push("## Pages", ...other.map((p) => `- [${line(p.title, 100)}](${linkOf(p.url)})`), "");
  return out.join("\n");
}

const ZERO_DECIMAL_CURRENCIES = new Set(["JPY", "KRW", "VND"]);

/** Stable ID <= 50 characters (Google Merchant max 50, OpenAI ACP max 100). */
function stableId(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  if (clean.length <= 50 && !/\s/.test(clean)) return clean;
  const hash = createHash("sha256").update(clean).digest("hex").slice(0, 10);
  const tail = clean
    .replace(/^https?:\/\/[^/]+/i, "")
    .split("/")
    .filter(Boolean)
    .pop() || clean;
  const slug = tail
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 38);
  return slug ? `${slug}-${hash}` : hash;
}

/** Formats price as "<amount> <ISO 4217>" (e.g. "29.99 USD"), or null if amount or currency is unknown. */
function formatSpecPrice(
  priceLabel: string | null | undefined,
  priceRaw: string | null | undefined,
  currencyHint: string | null | undefined,
): string | null {
  const iso =
    (currencyHint && /^[A-Z]{3}$/i.test(currencyHint.trim())
      ? currencyHint.trim().toUpperCase()
      : null) || inferCurrencyFromPrice(priceLabel);
  if (!iso) return null;
  const numericSource = priceRaw ?? priceLabel ?? "";
  const cleaned = String(numericSource).replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  if (!cleaned) return null;
  const amount = Number(cleaned[0]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const formatted = ZERO_DECIMAL_CURRENCIES.has(iso)
    ? String(Math.round(amount))
    : amount.toFixed(2);
  return `${formatted} ${iso}`;
}

function variantLink(productLink: string, variantId: string): string {
  if (!/^\d+$/.test(variantId)) return productLink;
  try {
    const u = new URL(productLink);
    if (/\/products\//i.test(u.pathname) && !u.searchParams.has("variant")) {
      u.searchParams.set("variant", variantId);
      return u.href;
    }
  } catch {
    /* keep base product link */
  }
  return productLink;
}

export type ProductFeedItem = {
  id: string;
  item_id: string;
  item_group_id?: string;
  title: string;
  description: string;
  link: string;
  image_link: string;
  price: string;
  availability: "in_stock" | "out_of_stock";
  brand?: string;
  seller_name: string;
  seller_url: string;
  enable_search: true;
  enable_checkout: false;
};

/**
 * Product feed aligned with OpenAI's Product Feed Spec (ACP) and Google Merchant Center.
 * Emits one row per variant when `variants` exist (grouped by `item_group_id`).
 * Omits items missing any required spec field and omits `brand` unless known from store data.
 */
export function productFeed(
  shop: Pick<Shop, "name" | "site_url">,
  catalog: CatalogItem[],
): ProductFeedItem[] {
  const sellerUrl = absoluteHttpUrl(shop.site_url, shop.site_url) || shop.site_url;
  const sellerName = line(shop.name, 120);
  const out: ProductFeedItem[] = [];
  const seen = new Set<string>();

  for (const c of catalog) {
    if (c.kind !== "product") continue;
    if (out.length >= 5000) break;

    const baseTitle = line(c.title, 150);
    const description = line(c.description || c.title, 5000);
    const link = absoluteHttpUrl(c.url, sellerUrl);
    const imageLink = resolveProductImage(c.image, sellerUrl);
    if (!baseTitle || !description || !link || !imageLink) continue;

    const brand = c.brand?.trim() ? line(c.brand, 70) : undefined;
    const variants = Array.isArray(c.variants) && c.variants.length > 0 ? c.variants : null;

    if (variants) {
      const groupId = stableId(c.id || link || baseTitle);
      if (!groupId) continue;
      for (const v of variants) {
        if (out.length >= 5000) break;
        const availBool = typeof v.available === "boolean" ? v.available : c.available;
        if (typeof availBool !== "boolean") continue;
        const price = formatSpecPrice(
          v.price ?? c.price,
          v.price ? null : c.price_raw,
          c.currency,
        );
        if (!price) continue;
        let id = stableId(v.id || `${groupId}-${v.title}`);
        if (!id) continue;
        if (id === groupId) id = stableId(`v-${id}`);
        if (seen.has(id)) continue;
        seen.add(id);

        const opt = line(v.title, 60);
        const title =
          opt && opt !== "Default Title" && !baseTitle.toLowerCase().includes(opt.toLowerCase())
            ? line(`${baseTitle} - ${opt}`, 150)
            : baseTitle;
        out.push({
          id,
          item_id: id,
          item_group_id: groupId,
          title,
          description,
          link: variantLink(link, v.id),
          image_link: imageLink,
          price,
          availability: availBool ? "in_stock" : "out_of_stock",
          ...(brand ? { brand } : {}),
          seller_name: sellerName,
          seller_url: sellerUrl,
          enable_search: true,
          enable_checkout: false,
        });
      }
      continue;
    }

    if (typeof c.available !== "boolean") continue;
    const price = formatSpecPrice(c.price, c.price_raw, c.currency);
    if (!price) continue;
    const id = stableId(c.variant_id || c.id || link);
    if (!id || seen.has(id)) continue;
    seen.add(id);

    out.push({
      id,
      item_id: id,
      title: baseTitle,
      description,
      link,
      image_link: imageLink,
      price,
      availability: c.available ? "in_stock" : "out_of_stock",
      ...(brand ? { brand } : {}),
      seller_name: sellerName,
      seller_url: sellerUrl,
      enable_search: true,
      enable_checkout: false,
    });
  }
  return out;
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Google Merchant Center RSS 2.0 XML product feed (xmlns:g="http://base.google.com/ns/1.0"). */
export function productFeedXml(
  shop: Pick<Shop, "name" | "site_url">,
  catalog: CatalogItem[],
): string {
  const items = productFeed(shop, catalog);
  const sellerUrl = absoluteHttpUrl(shop.site_url, shop.site_url) || shop.site_url;
  const rows = items.map((item) => {
    const fields = [
      `      <g:id>${escapeXml(item.id)}</g:id>`,
      ...(item.item_group_id
        ? [`      <g:item_group_id>${escapeXml(item.item_group_id)}</g:item_group_id>`]
        : []),
      `      <g:title>${escapeXml(item.title)}</g:title>`,
      `      <g:description>${escapeXml(item.description)}</g:description>`,
      `      <g:link>${escapeXml(item.link)}</g:link>`,
      `      <g:image_link>${escapeXml(item.image_link)}</g:image_link>`,
      `      <g:price>${escapeXml(item.price)}</g:price>`,
      `      <g:availability>${escapeXml(item.availability)}</g:availability>`,
      ...(item.brand ? [`      <g:brand>${escapeXml(item.brand)}</g:brand>`] : []),
    ];
    return `    <item>\n${fields.join("\n")}\n    </item>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    `    <title>${escapeXml(line(shop.name, 120))}</title>`,
    `    <link>${escapeXml(sellerUrl)}</link>`,
    `    <description>${escapeXml(`Products from ${line(shop.name, 120)}`)}</description>`,
    ...rows,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
