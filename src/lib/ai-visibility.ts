/**
 * "Can ChatGPT find your shop?": a readiness score, plus two files Welcly hosts for each shop
 * from what it already read on the shop's site: an llms.txt summary and a product feed using the
 * fields AI shopping agents ask for (id, title, description, url, brand, seller, image,
 * availability, price). Nothing is invented: every value comes from the shop's own pages.
 */
import { pageKind } from "./page-kinds";
import type { CatalogItem, Shop, SourcePage } from "./types";

export const AI_BOTS = ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Google-Extended", "ClaudeBot"] as const;

/** Bots a robots.txt blocks from the whole site (a group with "Disallow: /"). */
export function blockedBots(robots: string): string[] {
  const groups: Array<{ agents: string[]; rules: string[] }> = [];
  let current: { agents: string[]; rules: string[] } | null = null;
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
    } else if (current) current.rules.push(`${key}:${value}`);
  }
  const fullBlock = (g: { rules: string[] }) =>
    g.rules.includes("disallow:/") && !g.rules.some((r) => r === "allow:/");
  return AI_BOTS.filter((bot) => {
    const own = groups.find((g) => g.agents.includes(bot.toLowerCase()));
    const group = own || groups.find((g) => g.agents.includes("*"));
    return group ? fullBlock(group) : false;
  });
}

export type VisibilityCheck = { id: string; label: string; ok: boolean; points: number; fix: string };

export function visibilityChecks(input: {
  catalog: CatalogItem[];
  pages: SourcePage[];
  robots: string | null;
  hasLlmsTxt: boolean;
}): { score: number; checks: VisibilityCheck[] } {
  const products = input.catalog.filter((c) => c.kind === "product");
  const share = (f: (c: CatalogItem) => boolean) => (products.length ? products.filter(f).length / products.length : 0);
  const has = (re: RegExp) =>
    input.pages.some((p) => pageKind(p.url, p.title) === "policies" && re.test(`${p.url} ${p.title}`));
  const blocked = input.robots ? blockedBots(input.robots) : [];
  const checks: VisibilityCheck[] = [
    {
      id: "products",
      label: products.length ? `${products.length} products found with prices` : "No products found",
      ok: products.length > 0 && share((c) => Boolean(c.price)) >= 0.8,
      points: 20,
      fix: "Make sure each product page shows its price as text, then re-read your site.",
    },
    {
      id: "images",
      label: "Products have photos",
      ok: share((c) => Boolean(c.image)) >= 0.8,
      points: 10,
      fix: "Add a main photo to every product.",
    },
    {
      id: "stock",
      label: "Stock status is published",
      ok: share((c) => c.available != null) >= 0.8,
      points: 10,
      fix: "Shopify and WooCommerce publish this automatically. On other platforms, show “In stock” or “Sold out” on each product page.",
    },
    {
      id: "shipping",
      label: "Shipping or delivery page",
      ok: has(/ship|deliver/i),
      points: 15,
      fix: "Add a page that says where you ship, how long it takes and what it costs.",
    },
    {
      id: "returns",
      label: "Returns or refund page",
      ok: has(/return|refund|exchange/i),
      points: 15,
      fix: "Add a returns page with the time limit and how to send something back.",
    },
    {
      id: "robots",
      label: blocked.length ? `Your robots.txt blocks ${blocked.join(", ")}` : "AI search bots are allowed to read your site",
      ok: input.robots !== null && blocked.length === 0,
      points: 20,
      fix: input.robots === null
        ? "We couldn’t read your robots.txt. Check that yoursite/robots.txt opens."
        : "Remove the “Disallow: /” rule for these bots in robots.txt (your platform’s SEO settings), so AI search can read your pages.",
    },
    {
      id: "llms",
      label: "llms.txt summary on your site",
      ok: input.hasLlmsTxt,
      points: 10,
      fix: "Use the llms.txt below: download it and upload it to your site’s root, or link to it.",
    },
  ];
  return { score: checks.reduce((n, c) => n + (c.ok ? c.points : 0), 0), checks };
}

const line = (s: string | null | undefined, n = 300) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

export function llmsTxt(shop: Pick<Shop, "name" | "site_url">, pages: SourcePage[], catalog: CatalogItem[]) {
  const policies = pages.filter((p) => pageKind(p.url, p.title) === "policies").slice(0, 15);
  const other = pages.filter((p) => pageKind(p.url, p.title) === "pages").slice(0, 20);
  const products = catalog.filter((c) => c.kind === "product").slice(0, 100);
  const about = other.find((p) => /about|story|who we are/i.test(`${p.url} ${p.title}`)) || pages[0];
  const out = [`# ${line(shop.name, 120)}`, ""];
  if (about) out.push(`> ${line(about.text, 280)}`, "");
  out.push(`Website: ${shop.site_url}`, "");
  if (policies.length) out.push("## Policies", ...policies.map((p) => `- [${line(p.title, 100)}](${p.url})`), "");
  if (products.length)
    out.push(
      "## Products",
      ...products.map((c) => `- [${line(c.title, 120)}](${c.url})${c.price ? `: ${line(c.price, 40)}` : ""}${c.available === false ? " (sold out)" : ""}`),
      "",
    );
  if (other.length) out.push("## Pages", ...other.map((p) => `- [${line(p.title, 100)}](${p.url})`), "");
  return out.join("\n");
}

/** Product feed with the fields AI shopping agents use. */
export function productFeed(shop: Pick<Shop, "name" | "site_url">, catalog: CatalogItem[]) {
  return catalog
    .filter((c) => c.kind === "product" && c.price)
    .slice(0, 1000)
    .map((c) => {
      const amount = Number(String(c.price_raw ?? c.price ?? "").replace(/[^0-9.]/g, "")) || null;
      return {
        item_id: c.variant_id || c.id,
        title: line(c.title, 150),
        description: line(c.description || c.title, 5000),
        url: c.url,
        brand: shop.name,
        seller_name: shop.name,
        seller_url: shop.site_url,
        image_url: c.image,
        availability: c.available === false ? "out_of_stock" : c.available === true ? "in_stock" : "unknown",
        price: c.price,
        price_amount: amount,
      };
    });
}
