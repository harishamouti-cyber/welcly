import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { randomUUID } from "node:crypto";
import { Agent, fetch as secureFetch } from "undici";
import * as cheerio from "cheerio";
import type { SourcePage } from "./types";

const denied = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  denied.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const)
  denied.addSubnet(ip, bits, "ipv6");

export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !denied.check(address, "ipv4");
  if (family === 6)
    return /^[23][0-9a-f]{3}:/i.test(address) && !denied.check(address, "ipv6");
  return false;
}

export function sameSiteHost(a: string, b: string) {
  const strip = (h: string) =>
    h
      .toLowerCase()
      .replace(/^(www|us|uk|eu|row|int|ca|au|global|shop|store)\./, "");
  return a.toLowerCase() === b.toLowerCase() || strip(a) === strip(b);
}

export function normalizeSite(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.includes("://") ? input : `https://${input}`);
  } catch {
    throw new Error("Please enter a website like https://your-shop.com.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !["80", "443"].includes(url.port))
  )
    throw new Error(
      "Please use a public http or https website without a login or custom port.",
    );
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    (!host.includes(".") && !isIP(host)) ||
    (isIP(host) && !isPublicAddress(host))
  )
    throw new Error(
      "Please use a public shop website. Private addresses cannot be read.",
    );
  url.hash = "";
  url.search = "";
  return url;
}

const INFO_PAGE =
  /about|our-story|story|mission|contact|shipping|delivery|returns|refund|exchange|faq|hours|polic|visit|question|help|customer-service|customer-care|support|locations|stores|store-locator|ingredients|materials|sustainab|size-guide|sizing|care-guide|warranty|guarantee/i;
const LEGAL_NOISE =
  /privacy|cookie|terms-of|terms-and|\bterms\b|accessibility|ccpa|gdpr|do-not-sell|california-privacy|imprint|legal-notice|intellectual-property|modern-slavery|affiliate|careers|jobs|press|investor|wholesale/i;
const BLOCKED_PATH =
  /admin|account|login|signin|sign-in|register|cart|checkout|wp-admin|wp-login|wishlist|gift-card-balance/i;
const COLLECTION_PATH =
  /\/(collections|category|categories|c|department|browse)\/[^/]+\/?$/i;
const PRODUCT_PATH = /\/(products|product|p|item|items|pd)\/[^/]+\/?$/i;
const FALLBACK_PATHS = [
  "/policies/shipping-policy",
  "/policies/refund-policy",
  "/pages/shipping",
  "/pages/returns",
  "/pages/faq",
  "/pages/faqs",
  "/pages/about",
  "/pages/about-us",
  "/pages/contact",
  "/about",
  "/contact",
  "/faq",
  "/shipping",
  "/returns",
];

export function shopNameFrom(siteName: string) {
  const name = siteName
    .split(/\s[|–—•·]\s/)[0]
    ?.trim()
    .slice(0, 80);
  return name || "Shop";
}

function sameHost(home: URL, href: string) {
  try {
    const u = new URL(href, home);
    u.hash = "";
    u.search = "";
    if (
      !sameSiteHost(u.hostname, home.hostname) ||
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      BLOCKED_PATH.test(u.pathname) ||
      u.href === home.href
    )
      return null;
    if (u.hostname !== home.hostname) u.hostname = home.hostname;
    return u;
  } catch {
    return null;
  }
}

export function selectInfoPages(
  home: URL,
  links: { href: string; text: string }[],
) {
  const found: string[] = [];
  for (const link of links) {
    const u = sameHost(home, link.href);
    if (!u) continue;
    const label = `${u.pathname} ${link.text}`.slice(0, 240);
    if (
      INFO_PAGE.test(label) &&
      !LEGAL_NOISE.test(label) &&
      !COLLECTION_PATH.test(u.pathname) &&
      !PRODUCT_PATH.test(u.pathname) &&
      !found.includes(u.href)
    ) {
      found.push(u.href);
      if (found.length >= 6) break;
    }
  }
  return found;
}

export function selectShopPages(
  home: URL,
  links: { href: string; text: string }[],
) {
  const collections: string[] = [];
  const products: string[] = [];
  for (const link of links) {
    const u = sameHost(home, link.href);
    if (!u) continue;
    if (COLLECTION_PATH.test(u.pathname) && !collections.includes(u.href))
      collections.push(u.href);
    if (PRODUCT_PATH.test(u.pathname) && !products.includes(u.href))
      products.push(u.href);
  }
  return [
    ...selectInfoPages(home, links),
    ...collections.slice(0, 3),
    ...products.slice(0, 3),
  ].slice(0, 10);
}

function cleanText(raw: string) {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&rsquo;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractJsonLd($: cheerio.CheerioAPI): string[] {
  const lines: string[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html();
    if (!raw || raw.length > 200_000) return;
    try {
      const parsed = JSON.parse(raw);
      const visit = (node: unknown) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          for (const item of node) visit(item);
          return;
        }
        const obj = node as Record<string, unknown>;
        if (Array.isArray(obj["@graph"])) visit(obj["@graph"]);
        const type = String(obj["@type"] || "");
        if (/FAQPage/i.test(type) && Array.isArray(obj.mainEntity))
          visit(obj.mainEntity);
        if (/Question/i.test(type)) {
          const q = cleanText(String(obj.name || ""));
          const ansObj = obj.acceptedAnswer as Record<string, unknown> | undefined;
          const a = cleanText(String(ansObj?.text || ""));
          if (q && a) lines.push(`${q.replace(/\?*$/, "?")} ${a}`);
        }
        if (/^(Product|ProductGroup)$/i.test(type) && obj.name) {
          const name = cleanText(String(obj.name));
          const desc = cleanText(String(obj.description || ""))
            .replace(/\.\s+/g, "; ")
            .slice(0, 220);
          const category = cleanText(String(obj.category || ""));
          const offers = Array.isArray(obj.offers)
            ? (obj.offers[0] as Record<string, unknown> | undefined)
            : (obj.offers as Record<string, unknown> | undefined);
          const price = cleanText(
            String(offers?.price || offers?.lowPrice || ""),
          );
          const currency = cleanText(String(offers?.priceCurrency || ""));
          const detail = [
            name,
            category ? `type ${category}` : "",
            price ? `price ${currency ? `${currency} ` : ""}${price}` : "",
            desc,
          ]
            .filter(Boolean)
            .join(", ");
          if (detail.length > 10) lines.push(`Product: ${detail}.`);
        }
      };
      visit(parsed);
    } catch {
      /* Ignore malformed structured data blocks. */
    }
  });
  return lines;
}

export function extractPage(html: string, url: string) {
  const $ = cheerio.load(html);
  const documentTitle = $("title").first().text().replace(/\s+/g, " ").trim();
  const siteName = (
    $('meta[property="og:site_name"]').attr("content") ||
    documentTitle ||
    new URL(url).hostname
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const metaDesc = cleanText(
    $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      "",
  );
  const heading = ($("main h1").first().text() || $("h1").first().text())
    .replace(/\s+/g, " ")
    .trim();
  // Collect links before chrome is removed. Shop menus usually live in header, nav, or footer.
  const links = $("a[href]")
    .map((_, el) => ({
      href: $(el).attr("href") || "",
      text: (
        $(el).text() ||
        $(el).attr("aria-label") ||
        $(el).attr("title") ||
        $(el).find("img[alt]").attr("alt") ||
        ""
      )
        .replace(/\s+/g, " ")
        .trim(),
    }))
    .get();

  const structuredLines = extractJsonLd($);
  const accordionLines: string[] = [];
  // Many Shopify themes place FAQ questions and answers inside <accordion><template> slots.
  $("accordion").each((_, el) => {
    const segments: string[] = [];
    $(el)
      .find("template")
      .each((__, tpl) => {
        const t = cleanText($(tpl).html() || "");
        if (t) segments.push(t);
      });
    const combined = segments.join(" ").trim();
    if (combined.length > 15 && !accordionLines.includes(combined))
      accordionLines.push(combined);
  });
  $("details").each((_, el) => {
    if ($(el).parents("nav,header,footer").length) return;
    const q = cleanText($(el).find("summary").first().text());
    const clone = $(el).clone();
    clone.find("summary,script,style").remove();
    const a = cleanText(clone.text());
    const combined = q && a ? `${q} ${a}` : "";
    if (
      combined.length > 15 &&
      combined.length < 900 &&
      !accordionLines.includes(combined)
    )
      accordionLines.push(combined);
  });

  $(
    'script,style,noscript,iframe,svg,nav,footer,header,form,button,[hidden],[aria-hidden="true"],template',
  ).remove();
  const root = $("main").length ? $("main").first() : $("body");
  const parts: string[] = [];
  const pushPart = (value: string) => {
    const t = value.replace(/\s+/g, " ").trim();
    if (t && !parts.includes(t)) parts.push(t);
  };

  root.find("h1,h2,h3,h4,p,li,dt,dd,address,td,blockquote").each((_, el) => {
    if ($(el).children("p,li").length) return;
    const tag = el.tagName?.toLowerCase() || "";
    const t = $(el).text().replace(/\s+/g, " ").trim();
    if (/^h[1-4]$|^dt$/.test(tag)) {
      if (t.length > 2 && t.length < 180) pushPart(t);
    } else if (t.length > 12 || (tag === "p" && t.length >= 4 && /^[A-Z\s&-]+$/.test(t))) {
      pushPart(t);
    }
  });
  for (const line of accordionLines) pushPart(line);
  for (const line of structuredLines) pushPart(line);
  if (parts.join("\n").length < 240) {
    root.find("div,section,article").each((_, el) => {
      if (
        $(el).children("div,p,li,ul,ol,table,section,article,h1,h2,h3,h4")
          .length
      )
        return;
      const t = $(el).text().replace(/\s+/g, " ").trim();
      if (t.length > 20 && t.length < 600) pushPart(t);
    });
  }
  root.find("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (!/\/(products|product|collections|category)\//i.test(href)) return;
    const t = $(el).text().replace(/\s+/g, " ").trim();
    if (
      t.length > 2 &&
      t.length < 120 &&
      !/^(shop now|learn more|buy now|view all|see all|quick add|quick shop)$/i.test(
        t,
      )
    )
      pushPart(t);
  });
  if (metaDesc.length > 25 && metaDesc.length < 400 && parts.join("\n").length < 600)
    pushPart(metaDesc);

  const text = (
    parts.join("\n") || root.text().replace(/\s+/g, " ").trim()
  ).slice(0, 26000);
  const title = (heading || documentTitle || siteName).slice(0, 160);
  return { title, siteName, text, links };
}

const pinnedAgents = new Map<
  string,
  { agent: Agent; expires: number; timer: NodeJS.Timeout }
>();

async function getPinnedAgent(hostname: string): Promise<Agent> {
  const now = Date.now();
  const cached = pinnedAgents.get(hostname);
  if (cached && cached.expires > now) return cached.agent;
  const addresses = await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some((x) => !isPublicAddress(x.address)))
    throw new Error("This website resolves to a private or reserved address.");
  // Pin the validated DNS answer to the connection, preventing DNS rebinding.
  const selected = addresses[0];
  const agent = new Agent({
    keepAliveTimeout: 10000,
    keepAliveMaxTimeout: 20000,
    connect: {
      lookup: (_host, options, callback) => {
        if (typeof options === "object" && options.all)
          callback(null, [selected]);
        else callback(null, selected.address, selected.family);
      },
    },
  });
  const timer = setTimeout(() => {
    pinnedAgents.delete(hostname);
    void agent.close();
  }, 20000);
  timer.unref();
  pinnedAgents.set(hostname, { agent, expires: now + 20000, timer });
  return agent;
}

async function fetchPublicWithUrl(
  url: URL,
  host: string,
  redirects = 0,
  accept: "text/html" | "application/json" = "text/html",
  browserUa = false,
  deadline = Infinity,
): Promise<{ body: string; finalUrl: URL }> {
  if (!sameSiteHost(url.hostname, host) || redirects > 5)
    throw new Error("A page redirected away from the shop website.");
  // Never start or wait on a request past the crawl's overall time budget,
  // so the create-clerk request finishes inside the hosting time limit.
  const remaining = deadline - Date.now();
  if (remaining < 1500) throw new Error("The website took too long to read.");
  normalizeSite(url.href);
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const agent = await getPinnedAgent(hostname);
  // Shopify edges rate-limit /products.json on custom or browser strings unless prefixed with node.
  const ua = browserUa
    ? "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    : "node (Welcly/1.0; public shop pages; +https://welcly.vercel.app)";
  let response;
  try {
    response = await secureFetch(url, {
      dispatcher: agent,
      redirect: "manual",
      signal: AbortSignal.timeout(Math.min(10000, remaining)),
      headers: {
        "user-agent": ua,
        accept,
        "accept-language": "en-US,en;q=0.9",
      },
    });
  } catch (error) {
    if (!browserUa && accept === "text/html")
      return fetchPublicWithUrl(url, host, redirects, accept, true, deadline);
    throw error;
  }
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    const next = response.headers.get("location");
    if (!next) throw new Error("This page could not be read.");
    return fetchPublicWithUrl(
      new URL(next, url),
      host,
      redirects + 1,
      accept,
      browserUa,
      deadline,
    );
  }
  if (
    !response.ok &&
    !browserUa &&
    accept === "text/html" &&
    (response.status === 403 || response.status === 406)
  ) {
    await response.body?.cancel();
    return fetchPublicWithUrl(url, host, redirects, accept, true, deadline);
  }
  if (response.status === 429 && redirects === 0 && !browserUa) {
    await response.body?.cancel();
    await new Promise((r) => setTimeout(r, 1200));
    return fetchPublicWithUrl(
      url,
      host,
      redirects + 1,
      accept,
      browserUa,
      deadline,
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(
      "The website did not let us read this page. Check the address or try another public page.",
    );
  }
  const contentType = response.headers.get("content-type") || "";
  if (accept === "text/html" && !contentType.includes("text/html")) {
    await response.body?.cancel();
    throw new Error("Please use a website page, rather than a file.");
  }
  if (accept === "application/json" && !contentType.includes("json")) {
    await response.body?.cancel();
    throw new Error("This shop did not publish a product list.");
  }
  const maxBytes = accept === "application/json" ? 3_000_000 : 2_500_000;
  const reader = response.body?.getReader();
  if (!reader) throw new Error("This page was empty.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      if (accept === "application/json")
        throw new Error("This page is too large to read.");
      chunks.push(
        value.subarray(0, Math.max(0, maxBytes - (size - value.byteLength))),
      );
      break;
    }
    chunks.push(value);
  }
  return {
    body: Buffer.concat(chunks).toString("utf8"),
    finalUrl: url,
  };
}

async function fetchPublic(
  url: URL,
  host: string,
  redirects = 0,
  accept: "text/html" | "application/json" = "text/html",
  deadline = Infinity,
): Promise<string> {
  return (await fetchPublicWithUrl(url, host, redirects, accept, false, deadline))
    .body;
}

type CatalogProduct = {
  id?: number | string;
  title?: string;
  handle?: string;
  product_type?: string;
  vendor?: string;
  tags?: string[] | string;
  body_html?: string;
  options?: { name?: string; values?: string[] }[];
  variants?: { title?: string; price?: string; available?: boolean }[];
};

function cleanTags(rawTags?: string[] | string): string[] {
  const list = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === "string"
      ? rawTags.split(",")
      : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const trimmed = item.trim();
    const value = (trimmed.includes(":") ? trimmed.split(":").pop() || "" : trimmed)
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const key = value.toLowerCase();
    if (
      value.length < 3 ||
      value.length > 28 ||
      seen.has(key) ||
      !/^[a-z0-9][a-z0-9\s&-]+$/i.test(value) ||
      /^(all|new|upsell|test|draft|hidden|nofind|ygroup|badge|filter|meta|swym|okendo|yotpo|klaviyo|loop|route|search|sort|sync|import|export|gid|back in stock|bestseller|best seller|featured|limit|promo|gift|final sale|[0-9]+)$/i.test(
        value,
      )
    )
      continue;
    seen.add(key);
    out.push(value);
    if (out.length >= 6) break;
  }
  return out;
}

const CURRENCY_SYMBOL: Record<string, string> = {
  USD: "$",
  GBP: "£",
  EUR: "€",
  CAD: "CA$",
  AUD: "A$",
  NZD: "NZ$",
  JPY: "¥",
  INR: "₹",
};

/** Reads the store's display currency from its homepage, if it says so. */
export function detectCurrency(html: string): string | null {
  const patterns = [
    /Shopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/,
    /<meta[^>]+property=["']og:price:currency["'][^>]+content=["']([A-Z]{3})["']/i,
    /<meta[^>]+content=["']([A-Z]{3})["'][^>]+property=["']og:price:currency["']/i,
    /"priceCurrency"\s*:\s*"([A-Z]{3})"/,
    /"currencyCode"\s*:\s*"([A-Z]{3})"/,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return match[1].toUpperCase();
  }
  return null;
}

/**
 * Formats a catalog price. Shopify's products.json has no currency, so the
 * symbol only appears when the store's own pages named the currency. An
 * unknown currency is left as a bare number rather than guessed as dollars.
 */
export function formatPrice(price: string, currency: string | null) {
  if (!currency) return price;
  const symbol = CURRENCY_SYMBOL[currency];
  return symbol ? `${symbol}${price}` : `${currency} ${price}`;
}

export function productLine(
  product: CatalogProduct,
  currency: string | null = null,
) {
  if (!product.title) return "";
  const rawTagText = Array.isArray(product.tags)
    ? product.tags.join(" ")
    : String(product.tags || "");
  if (
    /^sample$/i.test(product.product_type || "") ||
    /\b(algolia[_-]?ignore|nosto[_-]?exclude|free[_-]?sample|gwp)\b/i.test(
      rawTagText,
    ) ||
    /\bdeluxe sample\b/i.test(product.title)
  )
    return "";
  const options = (product.options || [])
    .flatMap((option) => option.values || [])
    .filter((value) => value && value !== "Default Title")
    .slice(0, 8);
  const price = product.variants?.find((variant) => variant.price)?.price;
  if (price === "0.00" || price === "0") return "";
  const tags = cleanTags(product.tags);
  const plain = cleanText(product.body_html || "")
    .replace(/\.\s+/g, "; ")
    .replace(/\.$/, "")
    .slice(0, 200);
  const typeText = product.product_type?.trim();
  const detail = [
    product.title.trim(),
    typeText ? `type ${typeText}` : "",
    options.length ? `options ${options.join(", ")}` : "",
    price ? `price ${formatPrice(price, currency)}` : "",
    tags.length ? `tags ${tags.join(", ")}` : "",
    plain,
  ]
    .filter(Boolean)
    .join(", ");
  return `Product: ${detail}.`;
}

async function readCatalog(
  home: URL,
  collectionHrefs: string[] = [],
  currency: string | null = null,
  deadline = Infinity,
) {
  const origin = new URL("/", home.origin);
  const collectionHandles = new Set<string>();
  for (const href of collectionHrefs) {
    try {
      const m = new URL(href, origin).pathname.match(/\/collections\/([^/?#]+)/i);
      if (m?.[1]) collectionHandles.add(m[1].toLowerCase());
    } catch {
      /* Ignore invalid collection URLs. */
    }
  }
  const urls: URL[] = [
    new URL("/collections/best-sellers/products.json?limit=100", origin),
    new URL("/products.json?limit=150&page=1", origin),
    new URL("/collections/all/products.json?limit=100", origin),
    new URL("/products.json?limit=150&page=2", origin),
    ...[...collectionHandles]
      .filter((h) => h !== "best-sellers" && h !== "all")
      .slice(0, 4)
      .map((h) => new URL(`/collections/${h}/products.json?limit=50`, origin)),
  ];
  const lines: string[] = [];
  const seenKeys = new Set<string>();
  const topHandlesByType = new Map<string, string>();
  const extraHandles: string[] = [];

  for (let i = 0; i < urls.length; i += 2) {
    if (lines.length >= 120 || deadline - Date.now() < 4000) break;
    const batch = await Promise.allSettled(
      urls.slice(i, i + 2).map(async (u) =>
        JSON.parse(
          await fetchPublic(u, home.hostname, 0, "application/json", deadline),
        ) as {
          products?: CatalogProduct[];
        },
      ),
    );
    for (const res of batch) {
      if (res.status !== "fulfilled") continue;
      for (const product of res.value.products || []) {
        const key = String(
          product.handle || product.id || product.title || "",
        ).toLowerCase();
        if (!key || seenKeys.has(key)) continue;
        const line = productLine(product, currency);
        if (!line) continue;
        seenKeys.add(key);
        lines.push(line);
        if (product.handle && /^[a-z0-9-_]+$/i.test(product.handle)) {
          const typeKey = (product.product_type || "general").toLowerCase();
          if (!topHandlesByType.has(typeKey) && topHandlesByType.size < 4)
            topHandlesByType.set(typeKey, product.handle);
          else if (extraHandles.length < 4) extraHandles.push(product.handle);
        }
        if (lines.length >= 160) break;
      }
    }
  }
  const productUrls = [
    ...topHandlesByType.values(),
    ...extraHandles,
  ]
    .slice(0, 3)
    .map((handle) => new URL(`/products/${handle}`, origin).href);

  return {
    text: lines.join("\n").slice(0, 32000),
    productUrls,
  };
}

function buildCandidates(home: URL, linked: string[]): string[] {
  const origin = new URL("/", home.origin);
  const out = [...linked];
  const add = (path: string) => {
    const href = new URL(path, origin).href;
    if (href !== home.href && !out.includes(href)) out.push(href);
  };
  const joined = out.join(" ");
  if (!/ship|deliver/i.test(joined)) add("/policies/shipping-policy");
  if (!/return|refund|exchange/i.test(joined)) add("/policies/refund-policy");
  if (!/faq|question|help/i.test(joined)) add("/pages/faq");
  if (!/about|story/i.test(joined)) add("/pages/about");
  if (!out.length) {
    for (const path of FALLBACK_PATHS) add(path);
  }
  return out.slice(0, 12);
}

// Shopify development stores redirect every page to /password.
export function isPasswordPage(url: string, text: string) {
  try {
    if (/^\/password\/?$/i.test(new URL(url).pathname)) return true;
  } catch {
    /* Not a URL; fall through to the text check. */
  }
  return /this (store|shop|site) is password protected/i.test(text) && text.length < 600;
}

// Reading room (WELCLY-READING-ROOM-SPEC.md §3): what the crawl reports
// while it runs. Every field comes from a page that was actually fetched.
export type CrawlEvent =
  | { type: "open"; host: string }
  | { type: "plan"; total: number }
  | {
      type: "page";
      n: number;
      path: string;
      title: string;
      found: string | null;
    }
  | { type: "skip"; path: string }
  | { type: "catalog"; count: number }
  | { type: "suggest"; question: string }
  | { type: "done"; slug: string; pages: number; skipped: number }
  | { type: "error"; message: string };

const ASKED_ABOUT =
  /\b(ship|ships|shipping|shipped|deliver|delivers|delivery|return|returns|refund|refunds|exchange|exchanges|price|prices|days|open|opening|hours|size|sizes|sizing|fits|handmade|dishwasher|warranty)\b|[£$€]/i;

// One sentence a shopper would ask about, copied word for word from the
// stored page text. Never rewritten; null when nothing fits.
export function pickFound(text: string): string | null {
  const sentences = text.match(/[^.!?\n]+[.!?]/g) || [];
  for (const raw of sentences) {
    const s = raw.trim();
    if (
      s.length >= 40 &&
      s.length <= 140 &&
      !s.startsWith("Product:") &&
      ASKED_ABOUT.test(s)
    )
      return s;
  }
  return null;
}

// A question a shopper would type, not a page heading like "How can we help?".
const SHOPPER_QUESTION =
  /^(do|does|can|could|is|are|will|when|where|which|what|how (long|much|many|do|does|can i|soon))\b/i;

// A first question the clerk can answer from the pages it just read.
// Rule-based: a FAQ question verbatim, otherwise a fixed question for the
// first page type that was actually read.
export function suggestQuestion(
  pages: { url: string; title: string; text: string }[],
): string | null {
  const label = (p: { url: string; title: string }) => {
    try {
      return `${new URL(p.url, "https://x.invalid").pathname} ${p.title}`;
    } catch {
      return p.title;
    }
  };
  const faq = pages.find((p) => /faq|question|help/i.test(label(p)));
  if (faq) {
    const q = (faq.text.match(/[^.!?\n]+\?/g) || [])
      .map((s) => s.trim())
      .find(
        (s) =>
          s.length >= 12 &&
          s.length <= 90 &&
          SHOPPER_QUESTION.test(s) &&
          !/\b(we|us)\s+help\b/i.test(s),
      );
    if (q) return q;
  }
  if (pages.some((p) => /ship|deliver/i.test(label(p))))
    return "How much is delivery?";
  if (pages.some((p) => /return|refund|exchange/i.test(label(p))))
    return "Can I return something?";
  if (pages.some((p) => p.title === "Products")) return "What do you sell?";
  return null;
}

function pathOf(href: string) {
  try {
    return new URL(href).pathname;
  } catch {
    return href;
  }
}

export async function crawlSite(
  input: string,
  shopId: string,
  {
    onProgress,
    signal,
  }: { onProgress?: (event: CrawlEvent) => void; signal?: AbortSignal } = {},
) {
  const initialHome = normalizeSite(input),
    started = Date.now(),
    // Vercel stops the create request at 60 seconds; leave room to save.
    deadline = started + 50000;
  let n = 0;
  const emit = onProgress ?? (() => {});
  const stopIfCancelled = () => {
    if (signal?.aborted) throw new Error("The reading was cancelled.");
  };
  const reportPage = (page: { url: string; title: string; text: string }) =>
    emit({
      type: "page",
      n: ++n,
      path: pathOf(page.url),
      title: page.title,
      found: pickFound(page.text),
    });
  try {
    const firstFetch = await fetchPublicWithUrl(
      initialHome,
      initialHome.hostname,
      0,
      "text/html",
      false,
      deadline,
    );
    const home = firstFetch.finalUrl;
    const first = extractPage(firstFetch.body, home.href);
    if (isPasswordPage(home.href, first.text))
      throw new Error(
        "This store is password protected, so its pages can’t be read. In Shopify, turn off the password under Online Store → Preferences, then try again.",
      );
    const currency = detectCurrency(firstFetch.body);
    if (first.text.length < 60)
      throw new Error(
        "We could not find enough readable text. Try a public about, shipping, or FAQ page.",
      );
    const linked = selectShopPages(home, first.links);
    const candidates = buildCandidates(home, linked);
    const results = [{ ...first, url: home.href }];
    const crawledUrls = new Set<string>([home.href]);
    let skipped = 0;
    emit({ type: "open", host: home.hostname });
    // Home page + every candidate + the catalog step.
    emit({ type: "plan", total: candidates.length + 2 });
    reportPage(results[0]);

    // Small batches keep the total crawl bounded and respect the origin server.
    for (let i = 0; i < candidates.length; i += 3) {
      stopIfCancelled();
      if (Date.now() - started > 38000) {
        skipped += candidates.length - i;
        for (const href of candidates.slice(i))
          emit({ type: "skip", path: pathOf(href) });
        break;
      }
      const batch = await Promise.allSettled(
        candidates.slice(i, i + 3).map(async (u) => {
          const fetched = await fetchPublicWithUrl(
            new URL(u),
            home.hostname,
            0,
            "text/html",
            false,
            deadline,
          );
          const finalHref = fetched.finalUrl.href;
          return {
            ...extractPage(fetched.body, finalHref),
            url: finalHref,
          };
        }),
      );
      batch.forEach((result, j) => {
        if (
          result.status === "fulfilled" &&
          result.value.text.length > 40 &&
          !crawledUrls.has(result.value.url)
        ) {
          results.push(result.value);
          crawledUrls.add(result.value.url);
          reportPage(result.value);
        } else {
          skipped++;
          emit({ type: "skip", path: pathOf(candidates[i + j]) });
        }
      });
    }
    stopIfCancelled();

    const collectionHrefs = candidates.filter((href) =>
      COLLECTION_PATH.test(new URL(href).pathname),
    );
    const catalog = await readCatalog(
      home,
      collectionHrefs,
      currency,
      deadline,
    );
    const catalogUrl = new URL("/products.json", home.origin).href;
    if (catalog.text.length > 80 && !crawledUrls.has(catalogUrl)) {
      results.push({
        title: "Products",
        siteName: first.siteName,
        text: catalog.text,
        links: [],
        url: catalogUrl,
      });
      crawledUrls.add(catalogUrl);
      emit({ type: "catalog", count: catalog.text.split("\n").length });
    } else emit({ type: "skip", path: "/products.json" });
    stopIfCancelled();

    const existingProducts = [...crawledUrls].filter((u) =>
      PRODUCT_PATH.test(new URL(u).pathname),
    ).length;
    const detailTargets = catalog.productUrls
      .filter((u) => !crawledUrls.has(u))
      .slice(0, Math.max(0, 2 - existingProducts));
    if (detailTargets.length && deadline - Date.now() > 6000) {
      const detailBatch = await Promise.allSettled(
        detailTargets.map(async (u) => {
          const fetched = await fetchPublicWithUrl(
            new URL(u),
            home.hostname,
            0,
            "text/html",
            false,
            deadline,
          );
          const finalHref = fetched.finalUrl.href;
          return {
            ...extractPage(fetched.body, finalHref),
            url: finalHref,
          };
        }),
      );
      for (const result of detailBatch) {
        if (
          result.status === "fulfilled" &&
          result.value.text.length > 40 &&
          !crawledUrls.has(result.value.url)
        ) {
          results.push(result.value);
          crawledUrls.add(result.value.url);
          reportPage(result.value);
        }
      }
    }

    const pages: SourcePage[] = results.map((x) => ({
      id: randomUUID(),
      shop_id: shopId,
      url: x.url,
      title: x.title,
      text: x.text,
      fetched_at: new Date().toISOString(),
    }));
    return {
      name: shopNameFrom(first.siteName || first.title),
      url: new URL("/", home.origin).href,
      pages,
      skipped,
    };
  } finally {
    for (const [hostKey, entry] of pinnedAgents.entries()) {
      if (sameSiteHost(hostKey, initialHome.hostname)) {
        clearTimeout(entry.timer);
        pinnedAgents.delete(hostKey);
        await entry.agent.close();
      }
    }
  }
}
