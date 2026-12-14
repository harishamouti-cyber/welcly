import * as cheerio from "cheerio";
import { productLine } from "@/lib/crawler";
import type { CatalogItem, ShopBrand } from "@/lib/types";

type ShopifyProduct = {
  id?: number | string;
  title?: string;
  handle?: string;
  product_type?: string;
  vendor?: string;
  tags?: string[] | string;
  body_html?: string;
  featured_image?: string | { src?: string };
  image?: string | { src?: string } | null;
  images?: Array<string | { src?: string }>;
  options?: { name?: string; values?: string[] }[];
  variants?: {
    id?: number | string;
    title?: string;
    price?: string;
    compare_at_price?: string;
    available?: boolean;
    featured_image?: string | { src?: string } | null;
    option1?: string;
    option2?: string;
    option3?: string;
  }[];
};

const DUMMY_IMAGE_RE =
  /(?:^|[/_.-])(placeholder|no[-_]?image|default[-_]?product|missing[-_]?image|spacer|blank|pixel|1x1|coming[-_]?soon|transparent)(?:[/_.-]|$)/i;

/**
 * Resolves a product image URL against the store's base URL and rejects
 * data URIs, tracking pixels, SVG icons/logos, and known dummy/placeholder images.
 */
export function resolveProductImage(
  src?: string | null,
  baseUrl?: string,
): string | null {
  if (!src) return null;
  const cleaned = src.trim();
  if (!cleaned || /^(?:data|blob|javascript):/i.test(cleaned)) return null;
  let resolved: URL;
  try {
    if (cleaned.startsWith("//")) {
      resolved = new URL(`https:${cleaned}`);
    } else if (/^https?:\/\//i.test(cleaned)) {
      resolved = new URL(cleaned);
    } else if (baseUrl) {
      resolved = new URL(cleaned, baseUrl);
    } else {
      return null;
    }
  } catch {
    return null;
  }
  if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return null;
  const path = resolved.pathname.toLowerCase();
  if (DUMMY_IMAGE_RE.test(path)) return null;
  if (/\.svg$/i.test(path)) return null;
  return resolved.href;
}

function firstImage(product: ShopifyProduct, origin?: string): string | null {
  const candidates: Array<string | null | undefined> = [
    typeof product.featured_image === "string"
      ? product.featured_image
      : product.featured_image?.src,
    typeof product.image === "string" ? product.image : product.image?.src,
    ...(product.images || []).map((img) =>
      typeof img === "string" ? img : img?.src,
    ),
    ...(product.variants || []).map((v) =>
      typeof v.featured_image === "string"
        ? v.featured_image
        : v.featured_image?.src,
    ),
  ];
  for (const src of candidates) {
    const resolved = resolveProductImage(src, origin);
    if (resolved) return resolved;
  }
  return null;
}

function variantLabel(product: ShopifyProduct) {
  const options = (product.options || [])
    .flatMap((option) => option.values || [])
    .filter((value) => value && value !== "Default Title")
    .slice(0, 4);
  if (options.length) return options.join(" · ");
  const first = product.variants?.find(
    (v) => v.title && v.title !== "Default Title",
  );
  return first?.title || null;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  GBP: "£",
  EUR: "€",
  CAD: "CA$",
  AUD: "A$",
  NZD: "NZ$",
  JPY: "¥",
  CHF: "CHF ",
  INR: "₹",
  PKR: "Rs ",
  SEK: "SEK ",
  NOK: "NOK ",
  DKK: "DKK ",
  PLN: "PLN ",
  MXN: "MX$",
  BRL: "R$",
  SGD: "S$",
  HKD: "HK$",
  AED: "AED ",
  SAR: "SAR ",
};

/** Detects the store's ISO currency code from homepage/product HTML, or null if unknown. */
export function detectCurrency(html: string): string | null {
  if (!html) return null;
  const shopifyActive = html.match(
    /Shopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/i,
  );
  if (shopifyActive?.[1]) return shopifyActive[1].toUpperCase();

  const meta =
    html.match(
      /<meta[^>]+(?:property|name)=["'](?:og:price:currency|product:price:currency)["'][^>]+content=["']([A-Z]{3})["']/i,
    ) ||
    html.match(
      /<meta[^>]+content=["']([A-Z]{3})["'][^>]+(?:property|name)=["'](?:og:price:currency|product:price:currency)["']/i,
    );
  if (meta?.[1]) return meta[1].toUpperCase();

  const jsonLd = html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/i);
  if (jsonLd?.[1]) return jsonLd[1].toUpperCase();

  const shopJson = html.match(/"(?:presentment_)?currency"\s*:\s*"([A-Z]{3})"/i);
  if (shopJson?.[1]) return shopJson[1].toUpperCase();

  // Strip scripts/styles before counting visible currency symbols.
  const visible = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const counts: Array<[string, number]> = [
    ["GBP", (visible.match(/£\s?\d/g) || []).length],
    ["EUR", (visible.match(/€\s?\d/g) || []).length],
    ["USD", (visible.match(/\$\s?\d/g) || []).length],
    ["JPY", (visible.match(/¥\s?\d/g) || []).length],
    ["INR", (visible.match(/₹\s?\d/g) || []).length],
  ];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : null;
}

export function currencyPrefix(currency?: string | null): string {
  if (currency === undefined) return "$";
  if (!currency) return "";
  const code = currency.toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? `${code} `;
}

const SYMBOL_TO_CURRENCY: Array<[RegExp, string]> = [
  [/^CA\$/i, "CAD"],
  [/^US\$/i, "USD"],
  [/^A\$/i, "AUD"],
  [/^NZ\$/i, "NZD"],
  [/^MX\$/i, "MXN"],
  [/^HK\$/i, "HKD"],
  [/^S\$/i, "SGD"],
  [/^R\$/i, "BRL"],
  [/^Rs\.?\s/i, "PKR"],
  [/^£/, "GBP"],
  [/^€/, "EUR"],
  [/^\$/, "USD"],
  [/^¥/, "JPY"],
  [/^₹/, "INR"],
];

/** Infers an ISO 4217 currency code from a formatted price string when unambiguous, or null. */
export function inferCurrencyFromPrice(price?: string | null): string | null {
  if (!price) return null;
  const trimmed = price.trim();
  const isoPrefix = trimmed.match(/^([A-Z]{3})\s+[\d.,]/);
  if (isoPrefix?.[1]) return isoPrefix[1].toUpperCase();
  const isoSuffix = trimmed.match(/[\d.,]\s+([A-Z]{3})$/);
  if (isoSuffix?.[1]) return isoSuffix[1].toUpperCase();
  for (const [pattern, code] of SYMBOL_TO_CURRENCY) {
    if (pattern.test(trimmed)) return code;
  }
  return null;
}

export function formatPrice(
  price?: string | null,
  currency?: string | null,
): string | null {
  if (!price || price === "0" || price === "0.00") return null;
  const cleaned = String(price).replace(/,/g, "").trim();
  const n = Number(cleaned);
  // Undefined defaults to USD for backward compatibility; explicit null keeps bare number.
  const code = currency === undefined ? "USD" : currency;
  if (!Number.isFinite(n)) {
    const prefix = currencyPrefix(code);
    return prefix ? `${prefix}${price}` : String(price);
  }
  if (!code) {
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code.toUpperCase(),
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${currencyPrefix(code)}${n.toFixed(2)}`;
  }
}

export function shopifyProductToItem(
  product: ShopifyProduct,
  origin: string,
  fetchedAt: string,
  currency?: string | null,
): CatalogItem | null {
  const line = productLine(
    product as Parameters<typeof productLine>[0],
    currencyPrefix(currency),
  );
  if (!line || !product.title) return null;
  const handle = product.handle?.trim();
  const url = handle
    ? new URL(`/products/${handle}`, origin).href
    : new URL("/", origin).href;
  const priceRaw = product.variants?.find((v) => v.price)?.price || null;
  const variants = product.variants || [];
  const known = variants.some((v) => typeof v.available === "boolean");
  const available = known ? variants.some((v) => v.available) : null;
  const soldOut = variants
    .filter((v) => v.available === false && v.title && v.title !== "Default Title")
    .map((v) => v.title as string)
    .slice(0, 8);
  const firstAvailableVariant =
    variants.find((v) => v.available !== false && v.id != null) ||
    variants.find((v) => v.id != null);
  return {
    id: String(product.id || handle || product.title),
    kind: "product",
    title: product.title.trim().slice(0, 120),
    url,
    image: firstImage(product, origin),
    price: formatPrice(priceRaw, currency),
    price_raw: priceRaw,
    variant: variantLabel(product),
    description: line.replace(/^Product:\s*/i, "").slice(0, 520),
    fetched_at: fetchedAt,
    available,
    sold_out_options: available && soldOut.length ? soldOut.join(", ") : null,
    variant_id: firstAvailableVariant?.id != null ? String(firstAvailableVariant.id) : null,
    variants: pickableVariants(variants, currency),
    brand: product.vendor?.trim() ? product.vendor.trim().slice(0, 80) : null,
    currency: currency ? currency.toUpperCase() : null,
  };
}

/** The options a shopper can choose in the card (only when there is a real choice). */
function pickableVariants(variants: NonNullable<ShopifyProduct["variants"]>, currency?: string | null) {
  const real = variants.filter(
    (v) => v.id != null && /^\d+$/.test(String(v.id)) && v.title && v.title !== "Default Title",
  );
  if (real.length < 2) return null;
  return real.slice(0, 24).map((v) => ({
    id: String(v.id),
    title: String(v.title).slice(0, 40),
    available: typeof v.available === "boolean" ? v.available : null,
    price: formatPrice(v.price || null, currency),
  }));
}

export function catalogTextFromItems(items: CatalogItem[], maxChars = 48000) {
  return items
    .filter((item) => item.kind === "product")
    .map((item) => {
      const priceText = item.price
        ? `price ${item.price}`
        : item.price_raw
          ? `price ${item.price_raw}`
          : "";
      const bits = [
        item.title,
        item.variant ? `options ${item.variant}` : "",
        priceText,
        item.available === false ? "sold out" : item.available ? "in stock" : "",
        item.sold_out_options ? `sold out in ${item.sold_out_options}` : "",
        item.description || "",
      ]
        .filter(Boolean)
        .join(", ");
      return `Product: ${bits}.`;
    })
    .join("\n")
    .slice(0, maxChars);
}

/** Splits a full product catalog into multiple searchable pages so large shops are never truncated. */
export function catalogPageTextsFromItems(items: CatalogItem[], chunkChars = 36000): string[] {
  const lines = items
    .filter((item) => item.kind === "product")
    .map((item) => {
      const priceText = item.price
        ? `price ${item.price}`
        : item.price_raw
          ? `price ${item.price_raw}`
          : "";
      const bits = [
        item.title,
        item.variant ? `options ${item.variant}` : "",
        priceText,
        item.available === false ? "sold out" : item.available ? "in stock" : "",
        item.sold_out_options ? `sold out in ${item.sold_out_options}` : "",
        item.description || "",
      ]
        .filter(Boolean)
        .join(", ");
      return `Product: ${bits}.`;
    });
  const chunks: string[] = [];
  let current = "";
  for (const line of lines) {
    if (current && current.length + line.length + 1 > chunkChars) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function parseShopifyProductsJson(
  payload: unknown,
  origin: string,
  fetchedAt = new Date().toISOString(),
  currency?: string | null,
): CatalogItem[] {
  const products = (payload as { products?: ShopifyProduct[] })?.products || [];
  const out: CatalogItem[] = [];
  const seen = new Set<string>();
  for (const product of products) {
    const item = shopifyProductToItem(product, origin, fetchedAt, currency);
    if (!item) continue;
    const key = item.id.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function jsonLdNodes(html: string): Record<string, unknown>[] {
  const $ = cheerio.load(html);
  const nodes: Record<string, unknown>[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const raw = $(el).text();
      const data = JSON.parse(raw) as unknown;
      const stack = Array.isArray(data) ? data : [data];
      for (const item of stack) {
        if (!item || typeof item !== "object") continue;
        const obj = item as Record<string, unknown>;
        if (Array.isArray(obj["@graph"])) {
          for (const node of obj["@graph"]) {
            if (node && typeof node === "object")
              nodes.push(node as Record<string, unknown>);
          }
        } else nodes.push(obj);
      }
    } catch {
      /* ignore bad JSON-LD */
    }
  });
  return nodes;
}

function typeOf(node: Record<string, unknown>) {
  const t = node["@type"];
  if (Array.isArray(t)) return t.map(String);
  return t ? [String(t)] : [];
}

function offerPrice(node: Record<string, unknown>): {
  price: string | null;
  currency: string | null;
  available: boolean | null;
} {
  const offers = node.offers;
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  let price: string | null = null;
  let currency: string | null = null;
  let sawInStock = false;
  let sawOutOfStock = false;
  for (const offer of list) {
    if (!offer || typeof offer !== "object") continue;
    const rec = offer as {
      price?: string | number;
      lowPrice?: string | number;
      priceCurrency?: string;
      availability?: string;
    };
    if (typeof rec.availability === "string") {
      if (/(?:InStock|OnlineOnly|InStoreOnly|LimitedAvailability)/i.test(rec.availability)) {
        sawInStock = true;
      } else if (/(?:OutOfStock|SoldOut|Discontinued)/i.test(rec.availability)) {
        sawOutOfStock = true;
      }
    }
    if (price === null) {
      const p = rec.price ?? rec.lowPrice;
      if (p != null && String(p) !== "") {
        currency =
          typeof rec.priceCurrency === "string" && /^[A-Z]{3}$/i.test(rec.priceCurrency.trim())
            ? rec.priceCurrency.trim().toUpperCase()
            : null;
        price = String(p);
      }
    }
  }
  const available = sawInStock ? true : sawOutOfStock ? false : null;
  return { price, currency, available };
}

function brandOf(node: Record<string, unknown>): string | null {
  const b = node.brand;
  if (typeof b === "string" && b.trim()) return b.trim().slice(0, 80);
  if (b && typeof b === "object") {
    const name = (b as { name?: unknown }).name;
    if (typeof name === "string" && name.trim()) return name.trim().slice(0, 80);
  }
  return null;
}

function firstSrcFromSrcset(srcset?: string | null): string | null {
  if (!srcset) return null;
  const parts = srcset
    .split(",")
    .map((entry) => entry.trim().split(/\s+/)[0])
    .filter(Boolean);
  return parts[0] || null;
}

/** Extracts the real primary product photo from a product page's HTML metadata or gallery. */
export function extractPageProductImage(
  $: cheerio.CheerioAPI,
  pageUrl: string,
): string | null {
  const metaCandidates = [
    $('meta[property="og:image:secure_url"]').attr("content"),
    $('meta[property="og:image"]').attr("content"),
    $('meta[name="og:image"]').attr("content"),
    $('meta[name="twitter:image"]').attr("content"),
    $('meta[name="twitter:image:src"]').attr("content"),
    $('link[rel="image_src"]').attr("href"),
  ];
  for (const candidate of metaCandidates) {
    const resolved = resolveProductImage(candidate, pageUrl);
    if (resolved) return resolved;
  }

  const selectors = [
    'img[itemprop="image"]',
    ".woocommerce-product-gallery img",
    ".product-gallery img",
    ".product__media img",
    "[data-product-media] img",
    '[class*="product-image"] img',
    '[class*="product_image"] img',
    "main img",
  ];
  for (const selector of selectors) {
    const els = $(selector).toArray();
    for (const el of els) {
      const img = $(el);
      const meta = `${img.attr("alt") || ""} ${img.attr("class") || ""} ${img.attr("id") || ""}`;
      if (/\b(logo|icon|avatar|badge|payment|visa|mastercard|paypal|trust)\b/i.test(meta)) {
        continue;
      }
      const w = Number(img.attr("width") || "");
      const h = Number(img.attr("height") || "");
      if ((Number.isFinite(w) && w > 0 && w < 80) || (Number.isFinite(h) && h > 0 && h < 80)) {
        continue;
      }
      const raw =
        img.attr("src") ||
        img.attr("data-src") ||
        img.attr("data-lazy-src") ||
        img.attr("data-original") ||
        firstSrcFromSrcset(img.attr("srcset") || img.attr("data-srcset"));
      const resolved = resolveProductImage(raw, pageUrl);
      if (resolved) return resolved;
    }
  }
  return null;
}

function extractImageValue(val: unknown, baseUrl: string): string | null {
  if (!val) return null;
  if (typeof val === "string") return resolveProductImage(val, baseUrl);
  if (Array.isArray(val)) {
    for (const item of val) {
      const found = extractImageValue(item, baseUrl);
      if (found) return found;
    }
    return null;
  }
  if (typeof val === "object") {
    const obj = val as { url?: unknown; contentUrl?: unknown; src?: unknown };
    return (
      extractImageValue(obj.url, baseUrl) ||
      extractImageValue(obj.contentUrl, baseUrl) ||
      extractImageValue(obj.src, baseUrl)
    );
  }
  return null;
}

function imageOf(node: Record<string, unknown>, baseUrl: string): string | null {
  const direct = extractImageValue(node.image, baseUrl);
  if (direct) return direct;
  const variants = node.hasVariant;
  if (Array.isArray(variants)) {
    for (const v of variants) {
      if (v && typeof v === "object") {
        const found = extractImageValue((v as Record<string, unknown>).image, baseUrl);
        if (found) return found;
      }
    }
  }
  return null;
}

const PAGE_KEYS = new Map<string, string | null>();

/** Origin and path of an address, remembered: answers compare every product against every source. */
function pageKey(url: string): string | null {
  const hit = PAGE_KEYS.get(url);
  if (hit !== undefined) return hit;
  let key: string | null;
  try {
    const u = new URL(url);
    key = `${u.origin} ${u.pathname.replace(/\/+$/, "").toLowerCase()}`;
  } catch {
    key = null;
  }
  PAGE_KEYS.set(url, key);
  if (PAGE_KEYS.size > 20000) PAGE_KEYS.delete(PAGE_KEYS.keys().next().value as string);
  return key;
}

function samePageUrl(a: string, b: string): boolean {
  const ka = pageKey(a);
  const kb = pageKey(b);
  if (ka !== null && kb !== null) return ka === kb;
  return a.replace(/\/+$/, "").toLowerCase() === b.replace(/\/+$/, "").toLowerCase();
}

export function extractJsonLdCatalog(
  html: string,
  pageUrl: string,
  fetchedAt = new Date().toISOString(),
): CatalogItem[] {
  const $ = cheerio.load(html);
  const origin = new URL(pageUrl).origin;
  const fallbackCurrency = detectCurrency(html);
  let cachedPageImage: string | null | undefined;
  const pageImageFor = (itemUrl: string) => {
    if (!samePageUrl(itemUrl, pageUrl)) return null;
    if (cachedPageImage === undefined) {
      cachedPageImage = extractPageProductImage($, pageUrl);
    }
    return cachedPageImage;
  };
  const items: CatalogItem[] = [];
  for (const node of jsonLdNodes(html)) {
    const types = typeOf(node).map((t) => t.toLowerCase());
    const name = String(node.name || "").trim();
    if (!name) continue;
    const offer = offerPrice(node);
    const priceRaw = offer.price;
    const currency = offer.currency ?? fallbackCurrency;
    const url =
      typeof node.url === "string"
        ? new URL(node.url, origin).href
        : pageUrl;
    if (types.some((t) => t === "product" || t === "productgroup")) {
      items.push({
        id: String(node["@id"] || url || name),
        kind: "product",
        title: name.slice(0, 120),
        url,
        image: imageOf(node, pageUrl) || pageImageFor(url),
        price: formatPrice(priceRaw, currency),
        price_raw: priceRaw,
        variant: null,
        description: String(node.description || "").slice(0, 520) || null,
        fetched_at: fetchedAt,
        ...(offer.available !== null ? { available: offer.available } : {}),
        ...(brandOf(node) ? { brand: brandOf(node) } : {}),
        ...(currency ? { currency: currency.toUpperCase() } : {}),
        structured: true,
      });
    }
    if (
      types.some((t) =>
        ["service", "medicalprocedure", "beautytreatment"].includes(t),
      ) ||
      (types.includes("offer") &&
        /service|treatment|facial|cut|color|massage|appointment/i.test(name))
    ) {
      items.push({
        id: String(node["@id"] || `${url}#${name}`),
        kind: "service",
        title: name.slice(0, 120),
        url,
        image: imageOf(node, pageUrl) || pageImageFor(url),
        price: formatPrice(priceRaw, currency),
        price_raw: priceRaw,
        variant: null,
        description: String(node.description || "").slice(0, 520) || null,
        fetched_at: fetchedAt,
      });
    }
  }
  return items;
}

export function extractOpenGraphProduct(
  html: string,
  pageUrl: string,
  fetchedAt = new Date().toISOString(),
): CatalogItem | null {
  const $ = cheerio.load(html);
  const prop = (name: string) =>
    $(`meta[property="${name}"]`).attr("content")?.trim() ||
    $(`meta[name="${name}"]`).attr("content")?.trim() ||
    "";
  const type = prop("og:type").toLowerCase();
  const title = prop("og:title") || $("title").first().text().trim();
  const image = extractPageProductImage($, pageUrl);
  const amount =
    prop("product:price:amount") ||
    prop("og:price:amount") ||
    "";
  const currency =
    prop("product:price:currency") ||
    prop("og:price:currency") ||
    detectCurrency(html);
  if (!title) return null;
  if (!type.includes("product") && !amount && !/\/products?\//i.test(pageUrl))
    return null;
  const price = formatPrice(amount || null, currency);
  const ogBrand = prop("product:brand") || prop("og:brand") || null;
  const ogAvailRaw = (prop("product:availability") || prop("og:availability")).toLowerCase();
  const ogAvail =
    /\b(in ?stock|available)\b/.test(ogAvailRaw)
      ? true
      : /\b(out of stock|oos|sold out)\b/.test(ogAvailRaw)
        ? false
        : null;
  return {
    id: pageUrl,
    kind: "product",
    title: title.slice(0, 120),
    url: pageUrl,
    image,
    price,
    price_raw: amount || null,
    variant: null,
    description: prop("og:description").slice(0, 220) || null,
    fetched_at: fetchedAt,
    ...(ogAvail !== null ? { available: ogAvail } : {}),
    ...(ogBrand ? { brand: ogBrand.slice(0, 80) } : {}),
    ...(currency ? { currency: currency.toUpperCase() } : {}),
  };
}

export function extractBrandTheme(html: string, pageUrl: string): ShopBrand {
  const $ = cheerio.load(html);
  const origin = new URL(pageUrl).origin;
  const abs = (href?: string | null) => {
    if (!href) return null;
    try {
      return new URL(href, origin).href;
    } catch {
      return null;
    }
  };

  const themeColor =
    $('meta[name="theme-color"]').attr("content")?.trim() ||
    $('meta[name="msapplication-TileColor"]').attr("content")?.trim() ||
    null;

  let cssColor: string | null = null;
  const styleBlob = $("style")
    .map((_, el) => $(el).text())
    .get()
    .join("\n")
    .slice(0, 40000);
  const cssVar =
    styleBlob.match(
      /--(?:brand|primary|color-primary|theme|accent)[^:]*:\s*(#[0-9a-fA-F]{3,8}|rgb[a]?\([^)]+\))/i,
    ) ||
    styleBlob.match(
      /(?:brand|primary)[^:{]*\{[^}]*color:\s*(#[0-9a-fA-F]{3,8})/i,
    );
  if (cssVar?.[1]) cssColor = cssVar[1];

  const hex = normalizeHex(themeColor || cssColor);

  const logo =
    abs($('meta[property="og:image"]').attr("content")) ||
    abs($('link[rel="apple-touch-icon"]').attr("href")) ||
    abs($('link[rel="icon"][sizes="192x192"]').attr("href")) ||
    abs($('link[rel="icon"]').attr("href")) ||
    abs($('img[alt*="logo" i]').first().attr("src")) ||
    null;

  let font: string | null = null;
  const google = $('link[href*="fonts.googleapis.com"]').attr("href") || "";
  const family = google.match(/family=([^&:]+)/);
  if (family?.[1]) font = decodeURIComponent(family[1].replace(/\+/g, " "));
  if (!font) {
    const bodyFont = styleBlob.match(
      /(?:body|html)[^{]*\{[^}]*font-family:\s*([^;}{]+)/i,
    );
    if (bodyFont?.[1])
      font = bodyFont[1].replace(/["']/g, "").split(",")[0]?.trim() || null;
  }

  return {
    logo_url: logo,
    brand_color: hex,
    brand_font: font ? font.slice(0, 80) : null,
  };
}

function normalizeHex(input: string | null): string | null {
  if (!input) return null;
  const s = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const [, a, b, c] = s;
    return `#${a}${a}${b}${b}${c}${c}`.toUpperCase();
  }
  const rgb = s.match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    const hex = [rgb[1], rgb[2], rgb[3]]
      .map((n) => Number(n).toString(16).padStart(2, "0"))
      .join("");
    return `#${hex}`.toUpperCase();
  }
  return null;
}

function softStem(word: string) {
  let w = word.toLowerCase();
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  // "dresses" → "dress", "boxes" → "box", "watches" → "watch" (not "dresse").
  else if (w.length > 4 && /(ss|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w))
    w = w.slice(0, -1);
  return w;
}

const MATCH_STOPWORDS = new Set(
  "the and for with you your our are have has how much what which who does can any all this that from show tell about some sell get want need there their them its it's is was were will would could should please price prices cost costs size sizes come comes available stock".split(" "),
);

/** "Sage Sherpa Parka | rankpilot" → "Sage Sherpa Parka". Only the pipe form, never hyphens. */
export function stripSiteSuffix(title: string) {
  const cut = title.replace(/\s+\|\s+[^|]{1,60}$/, "").trim();
  return cut.length >= 2 ? cut : title;
}

function normalizePhrase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wordTokenList(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(softStem);
}

function hasExactPhrase(haystackNorm: string, needleNorm: string): boolean {
  if (!haystackNorm || !needleNorm || needleNorm.length < 3) return false;
  return ` ${haystackNorm} `.includes(` ${needleNorm} `);
}

const URL_SLUGS = new Map<string, string>();

/** The last part of a product address, remembered: every answer checks every product. */
function slugFromUrl(url: string): string {
  const hit = URL_SLUGS.get(url);
  if (hit !== undefined) return hit;
  const slug = readSlug(url);
  URL_SLUGS.set(url, slug);
  if (URL_SLUGS.size > 20000) URL_SLUGS.delete(URL_SLUGS.keys().next().value as string);
  return slug;
}

function readSlug(url: string): string {
  try {
    const seg = new URL(url).pathname.replace(/\/+$/, "").split("/").pop() || "";
    return normalizePhrase(decodeURIComponent(seg));
  } catch {
    return "";
  }
}

/**
 * What the matcher needs from one product, worked out once and kept until the product changes.
 * Every answer checks the question against every product, so on a shop with hundreds of
 * products, splitting and stemming each title again was most of the time a product answer took.
 */
type ItemIndex = {
  /** The text this was built from, to tell when a product changed. */
  title: string;
  description?: string | null;
  /** Lowercase title without a " | Shop" suffix, punctuation as spaces: for exact mentions. */
  norm: string;
  titleTokens: Set<string>;
  /** Title words in order, base title only ("Anytime No Show Sock" from "… - Deep Navy"). */
  baseList: string[];
  detailTokens: Set<string>;
  /** Pre-parsed numeric price (0 when unknown/free) for sub-millisecond filtering. */
  priceNum: number;
  /** Pre-parsed per-option stock map (lowercase option token -> true if any matching variant is in stock). */
  optionStock: Map<string, boolean>;
};
type Seen = {
  title: string;
  variant?: string | null;
  description?: string | null;
  available?: boolean | null;
  sold_out_options?: string | null;
  variantsLen: number;
  index: ItemIndex;
};
const ITEM_INDEX = new WeakMap<CatalogItem, Seen>();
/** By id, title and variant; the description is compared as is (hashing it on every request cost more). */
const ITEM_INDEX_BY_KEY = new Map<string, { sig: string; index: ItemIndex }>();

function itemKey(item: CatalogItem) {
  return `${item.id}\u0000${item.title}\u0000${item.variant || ""}`;
}

function buildOptionStock(item: CatalogItem): Map<string, boolean> {
  const map = new Map<string, boolean>();
  const record = (raw: string, avail: boolean) => {
    const clean = raw.toLowerCase().replace(/\s+/g, " ").trim();
    if (!clean || clean === "default title") return;
    if (avail || !map.has(clean)) map.set(clean, avail);
    for (const part of clean.split(/\s*\/\s*/)) {
      const p = part.trim();
      if (!p) continue;
      if (avail || !map.has(p)) map.set(p, avail);
    }
  };
  if (Array.isArray(item.variants) && item.variants.length) {
    for (const v of item.variants) {
      if (v.available === null) continue;
      record(v.title, v.available);
    }
    return map;
  }
  const soldOutSet = new Set(
    (item.sold_out_options || "")
      .split(/\s*,\s*/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  for (const s of soldOutSet) map.set(s, false);
  if (item.variant) {
    for (const opt of item.variant.split(/\s*[·,|/]\s*/)) {
      const k = opt.trim().toLowerCase();
      if (!k || k === "default title") continue;
      if (soldOutSet.has(k) || item.available === false) map.set(k, false);
      else map.set(k, true);
    }
  }
  return map;
}

function itemIndex(item: CatalogItem): ItemIndex {
  const vLen = item.variants?.length || 0;
  const hit = ITEM_INDEX.get(item);
  if (
    hit &&
    hit.title === item.title &&
    hit.variant === item.variant &&
    hit.description === item.description &&
    hit.available === item.available &&
    hit.sold_out_options === item.sold_out_options &&
    hit.variantsLen === vLen
  )
    return hit.index;
  const key = itemKey(item);
  const sig = `${item.description || ""}\u0000${item.price_raw || item.price || ""}\u0000${item.available ?? ""}\u0000${item.sold_out_options || ""}\u0000${vLen}`;
  const known = ITEM_INDEX_BY_KEY.get(key);
  let index = known && known.sig === sig ? known.index : undefined;
  if (!index) {
    const title = stripSiteSuffix(item.title);
    const priceNum = Number(String(item.price_raw ?? item.price ?? "").replace(/[^0-9.]/g, "")) || 0;
    const optionStock = buildOptionStock(item);
    index = {
      title: item.title,
      description: item.description,
      norm: normalizePhrase(title),
      titleTokens: new Set(wordTokenList(title)),
      baseList: wordTokenList(title.split(/\s+[-–|]\s+/)[0] || title),
      detailTokens: new Set(wordTokenList(`${item.variant || ""} ${item.description || ""}`)),
      priceNum: Number.isFinite(priceNum) ? priceNum : 0,
      optionStock,
    };
    ITEM_INDEX_BY_KEY.set(key, { sig, index });
    if (ITEM_INDEX_BY_KEY.size > 50000) ITEM_INDEX_BY_KEY.delete(ITEM_INDEX_BY_KEY.keys().next().value as string);
  }
  ITEM_INDEX.set(item, {
    title: item.title,
    variant: item.variant,
    description: item.description,
    available: item.available,
    sold_out_options: item.sold_out_options,
    variantsLen: vLen,
    index,
  });
  return index;
}

/**
 * One catalog's lookups: products sorted longest title first (exact mentions), and which
 * products use each word (scoring only looks at products that share a word with the question).
 * Kept per catalog list, and reused for a new list with the same products (each request loads
 * the shop again, so the list is a new object with the same items).
 */
type CatalogIndex = {
  items: CatalogItem[];
  indexes: ItemIndex[];
  ranked: Array<{ item: CatalogItem; norm: string }>;
  byWord: Map<string, number[]>;
};
const CATALOG_INDEX = new WeakMap<CatalogItem[], CatalogIndex>();
const RECENT_CATALOGS: CatalogIndex[] = [];

function sameItems(catalog: CatalogItem[], ix: CatalogIndex) {
  if (catalog.length !== ix.items.length) return false;
  for (let i = 0; i < catalog.length; i++) {
    const c = catalog[i];
    if (c !== ix.items[i] || c.title !== ix.indexes[i].title || c.description !== ix.indexes[i].description) return false;
  }
  return true;
}

function catalogIndex(catalog: CatalogItem[]): CatalogIndex {
  const hit = CATALOG_INDEX.get(catalog);
  if (hit && sameItems(catalog, hit)) return hit;
  // Same products as a recent list, field by field: reuse it without indexing each product.
  const sameFields = (ix: CatalogIndex) => {
    if (catalog.length !== ix.items.length) return false;
    for (let i = 0; i < catalog.length; i++) {
      const c = catalog[i];
      const o = ix.items[i];
      if (c.id !== o.id || c.title !== o.title || c.kind !== o.kind || c.url !== o.url || c.price !== o.price ||
        c.price_raw !== o.price_raw || c.image !== o.image || c.available !== o.available ||
        c.variant !== o.variant || c.description !== o.description)
        return false;
    }
    return true;
  };
  const again = RECENT_CATALOGS.find(sameFields);
  if (again) {
    // Same products in a new list: reuse the lookups, pointing at the caller's own items.
    const at = new Map(again.items.map((item, i) => [item, i]));
    const reused = { ...again, items: catalog, ranked: again.ranked.map((r) => ({ item: catalog[at.get(r.item)!], norm: r.norm })) };
    CATALOG_INDEX.set(catalog, reused);
    return reused;
  }
  const indexes = catalog.map(itemIndex);
  const ranked = catalog
    .map((item, i) => ({ item, norm: indexes[i].norm }))
    .filter((x) => x.norm.length >= 3)
    .sort((a, b) => b.norm.length - a.norm.length);
  const byWord = new Map<string, number[]>();
  indexes.forEach((ix, i) => {
    for (const w of new Set([...ix.titleTokens, ...ix.detailTokens])) {
      const list = byWord.get(w);
      if (list) list.push(i);
      else byWord.set(w, [i]);
    }
  });
  const built = { items: catalog, indexes, ranked, byWord };
  CATALOG_INDEX.set(catalog, built);
  RECENT_CATALOGS.unshift(built);
  if (RECENT_CATALOGS.length > 8) RECENT_CATALOGS.pop();
  return built;
}

/**
 * Finds exact catalog products explicitly named in an assistant reply or query,
 * ordered by first mention in the text (longest titles win over shorter prefixes).
 */
export function findMentionedCatalogItems(
  text: string,
  catalog: CatalogItem[],
  limit = 3,
): CatalogItem[] {
  if (!text || !catalog.length) return [];
  const normText = normalizePhrase(text);
  if (!normText) return [];
  const padded = ` ${normText} `;

  // Longest titles first so "Classic Leather Boot - Black" matches before "Classic Leather Boot".
  const ranked = catalogIndex(catalog).ranked;

  const hits: Array<{ item: CatalogItem; pos: number; len: number }> = [];
  const claimedSpans: Array<[number, number]> = [];
  const seen = new Set<string>();

  for (const { item, norm } of ranked) {
    const key = `${item.kind}:${item.id}`;
    if (seen.has(key)) continue;
    const idx = padded.indexOf(` ${norm} `);
    if (idx === -1) continue;
    const end = idx + norm.length + 1;
    // Skip shorter title completely inside an already-claimed longer product title span.
    if (claimedSpans.some(([s, e]) => idx >= s && end <= e)) continue;
    claimedSpans.push([idx, end]);
    seen.add(key);
    hits.push({ item, pos: idx, len: norm.length });
  }

  return hits
    .sort((a, b) => a.pos - b.pos || b.len - a.len)
    .slice(0, limit)
    .map((h) => h.item);
}

/**
 * Other words shoppers use for the same thing. A question word also matches its group, at a
 * slightly lower weight than the shop's own word, so "jumpers" finds the Cotton Knit Sweater
 * and "t-shirts" finds the tees. Only everyday product words, never brand or policy words.
 */
const SYNONYM_GROUPS = [
  ["tee", "tshirt"],
  ["sweater", "jumper", "pullover", "knit", "knitwear"],
  ["hoodie", "hoody", "sweatshirt"],
  ["pant", "trouser", "chino", "slack"],
  ["jean", "denim"],
  ["coat", "jacket", "parka", "outerwear"],
  ["shoe", "sneaker", "trainer", "runner", "footwear"],
  ["sandal", "slide", "flip flop"],
  ["boot", "bootie"],
  ["dress", "gown", "frock"],
  ["bag", "handbag", "purse", "tote"],
  ["hat", "cap", "beanie"],
  ["mug", "cup"],
  ["necklace", "pendant"],
  ["earring", "earing"],
  ["perfume", "fragrance", "scent", "cologne"],
  ["moisturiser", "moisturizer", "lotion"],
  ["sofa", "couch"],
  ["kid", "child", "children", "toddler", "baby"],
].map((g) => g.map(softStem));
const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS)
  for (const w of group) SYNONYMS.set(w, [...(SYNONYMS.get(w) || []), ...group.filter((x) => x !== w)]);

/** "t shirt", "t-shirts", "tshirts" → "tee"; done before splitting the question into words. */
function shopperWords(question: string) {
  return question
    .toLowerCase()
    .replace(/\bt[\s-]?shirts?\b/g, "tee")
    .replace(/\bflip[\s-]?flops?\b/g, "sandal")
    .replace(/\bkid['’]s\b/g, "kid");
}

/** Longest run of title words that appear next to each other, in order, in the question. */
function longestRun(title: string[], question: string[]) {
  let best = 0;
  for (let i = 0; i < question.length; i++) {
    for (let j = 0; j < title.length; j++) {
      let k = 0;
      while (i + k < question.length && j + k < title.length && question[i + k] === title[j + k]) k++;
      if (k > best) best = k;
    }
  }
  return best;
}

export type ProductFilterOptions = {
  maxPrice?: number | null;
  minPrice?: number | null;
  option?: string | null;
  colour?: string | null;
  inStockOnly?: boolean;
  ignoreStockFilter?: boolean;
};

const SIZE_ALIASES: Record<string, string[]> = {
  xxs: ["xxs", "xx-small", "extra extra small"],
  xs: ["xs", "x-small", "extra small", "extra-small"],
  s: ["s", "small"],
  small: ["small", "s"],
  m: ["m", "medium", "med"],
  medium: ["medium", "m", "med"],
  l: ["l", "large"],
  large: ["large", "l"],
  xl: ["xl", "x-large", "extra large", "extra-large"],
  xxl: ["xxl", "2xl", "xx-large"],
  "2xl": ["2xl", "xxl", "xx-large"],
  "3xl": ["3xl", "xxxl"],
};

const SIZE_NON_VALUES = new Set([
  "guide", "chart", "charts", "fit", "fits", "fitting", "run", "runs", "running",
  "up", "down", "range", "info", "information", "table", "do", "does", "is", "are",
  "should", "would", "help", "me", "my", "the", "a", "an", "for", "of", "and", "or",
  "available", "stock", "left", "option", "options",
]);

function optionAliases(raw: string): string[] {
  const clean = raw.toLowerCase().replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const base = clean.replace(/^size\s+/, "");
  const list = SIZE_ALIASES[base] || [base];
  return [...new Set([clean, base, ...list])];
}

/** Extracts simultaneous price ceiling/floor, size/colour option, and stock constraints from a shopper query. */
export function extractQueryConstraints(question: string): ProductFilterOptions {
  const q = question.toLowerCase();
  const maxM = q.match(/\b(?:under|below|less than|cheaper than|up to|max(?:imum)?)\s*[$£€]?\s*(\d+(?:[.,]\d+)?)\b/);
  const minM = q.match(/\b(?:over|above|more than|at least|min(?:imum)?)\s*[$£€]?\s*(\d+(?:[.,]\d+)?)\b/);
  const maxPrice = maxM ? Number(maxM[1].replace(",", ".")) : null;
  const minPrice = minM ? Number(minM[1].replace(",", ".")) : null;

  let option: string | null = null;
  const sizeM = q.match(/\bsize\s+([a-z0-9]+(?:\.[0-9]+)?)\b/);
  if (sizeM && !SIZE_NON_VALUES.has(sizeM[1])) {
    option = sizeM[1];
  } else {
    const inSizeM = q.match(
      /\bin\s+(xxs|xs|s|m|l|xl|xxl|2xl|3xl|small|medium|large|extra[- ]?small|extra[- ]?large)\b/,
    );
    if (inSizeM) option = inSizeM[1].replace(/\s+/g, " ");
  }

  const colourM = q.match(
    /\bin\s+(black|white|red|blue|navy|green|grey|gray|pink|purple|yellow|orange|brown|beige|cream|tan|olive|sage|ivory|gold|silver|burgundy|khaki|teal)\b/,
  );
  const colour = colourM ? colourM[1] : null;
  const inStockOnly =
    Boolean(option) || /\b(in stock|available now|ready to ship)\b/.test(q);

  return {
    maxPrice: maxPrice && Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : null,
    minPrice: minPrice && Number.isFinite(minPrice) && minPrice > 0 ? minPrice : null,
    option,
    colour,
    inStockOnly,
  };
}

/** True only when the product is available AND carries the requested size/option in stock. */
export function matchesVariantConstraint(item: CatalogItem, option: string): boolean {
  if (item.available === false) return false;
  const aliases = optionAliases(option);
  if (!aliases.length) return true;
  const stock = itemIndex(item).optionStock;
  if (stock.size > 0) {
    for (const a of aliases) {
      if (stock.get(a) === true) return true;
    }
    for (const [k, avail] of stock.entries()) {
      if (!avail) continue;
      for (const a of aliases) {
        const esc = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`^(?:size\\s+|us\\s+|uk\\s+|eu\\s+|m|w)?${esc}(?:\\.0)?$`).test(k)) {
          return true;
        }
      }
    }
    return false;
  }
  const hay = `${item.title} ${item.variant || ""} ${item.description || ""}`.toLowerCase();
  return aliases.some((a) => {
    const esc = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![a-z0-9.])${esc}(?![a-z0-9.])`).test(hay);
  });
}

function stripConstraintPhrases(question: string): string {
  return question
    .replace(/\b(?:under|below|less than|cheaper than|up to|max(?:imum)?|over|above|more than|at least|min(?:imum)?)\s*[$£€]?\s*\d+(?:[.,]\d+)?\b/gi, " ")
    .replace(/\bsize\s+[a-z0-9]+(?:\.[0-9]+)?\b/gi, " ")
    .replace(/\bin\s+(?:xxs|xs|s|m|l|xl|xxl|2xl|3xl|small|medium|large|extra[- ]?small|extra[- ]?large)\b/gi, " ")
    .replace(/\b(?:in stock|available now|ready to ship)\b/gi, " ");
}

function isStockCheckQuery(question: string): boolean {
  return (
    /\b(out of stock|sold out|restock|back in stock)\b/i.test(question) ||
    /^\s*(?:is|are)\b.*\b(?:in stock|availab(?:le|ility))\b/i.test(question)
  );
}

export type ProductMatch = {
  items: CatalogItem[];
  /** "exact": named in full or every title word asked for; "strong": clear best match; "weak": a guess. */
  strength: "exact" | "strong" | "weak" | "none";
};

export function matchCatalogItems(
  question: string,
  catalog: CatalogItem[],
  limit = 3,
  opts?: ProductFilterOptions,
): CatalogItem[] {
  return findProducts(question, catalog, limit, opts).items;
}

/** Products a question asks for, best first, with simultaneous variant/stock + price + category filtering. */
export function findProducts(
  question: string,
  catalog: CatalogItem[],
  limit = 3,
  opts?: ProductFilterOptions,
): ProductMatch {
  const none: ProductMatch = { items: [], strength: "none" };
  if (!catalog.length) return none;
  const normQ = normalizePhrase(question);

  const ignoreAutoStock = Boolean(opts?.ignoreStockFilter) || isStockCheckQuery(question);
  const auto = extractQueryConstraints(question);
  const maxPrice = opts?.maxPrice !== undefined ? opts.maxPrice : auto.maxPrice;
  const minPrice = opts?.minPrice !== undefined ? opts.minPrice : auto.minPrice;
  const option = opts?.option !== undefined ? opts.option : ignoreAutoStock ? null : auto.option;
  const colour = opts?.colour !== undefined ? opts.colour : ignoreAutoStock ? null : auto.colour;
  const inStockOnly =
    opts?.inStockOnly !== undefined ? opts.inStockOnly : ignoreAutoStock ? false : Boolean(auto.inStockOnly);
  const hasConstraints = Boolean(
    (maxPrice && maxPrice > 0) || (minPrice && minPrice > 0) || option || colour || inStockOnly,
  );

  const passesConstraints = (item: CatalogItem, ix?: ItemIndex): boolean => {
    if (!hasConstraints) return true;
    const idx = ix || itemIndex(item);
    if (inStockOnly && item.available === false) return false;
    if (maxPrice && maxPrice > 0 && !(idx.priceNum > 0 && idx.priceNum <= maxPrice)) return false;
    if (minPrice && minPrice > 0 && !(idx.priceNum >= minPrice)) return false;
    if (option && !matchesVariantConstraint(item, option)) return false;
    if (colour) {
      if (idx.optionStock.size > 0 && idx.optionStock.get(colour) === false) return false;
      const hay = `${item.title} ${item.variant || ""} ${item.description || ""}`.toLowerCase();
      if (!hay.includes(colour)) return false;
    }
    return true;
  };

  // 1. Exact full product title or URL handle match wins cleanly — never drags in wrong products.
  const exactTitleHits = findMentionedCatalogItems(question, catalog, hasConstraints ? Math.max(limit * 4, 12) : limit)
    .filter((item) => passesConstraints(item));
  if (exactTitleHits.length) return { items: exactTitleHits.slice(0, limit), strength: "exact" };

  const slugHits = catalog.filter((item) => {
    const slug = slugFromUrl(item.url);
    return slug.length >= 4 && hasExactPhrase(normQ, slug) && passesConstraints(item);
  });
  if (slugHits.length) return { items: slugHits.slice(0, limit), strength: "exact" };

  // 2. Whole-word stemmed scoring (no substring collisions like "tea" inside "steam").
  const cleanedQ = hasConstraints ? stripConstraintPhrases(question) : question;
  const shopper = shopperWords(cleanedQ);
  const allWords = (shopper.match(/[\p{L}\p{N}]+/gu) || []).map(softStem);
  const words = [
    ...new Set(
      (shopper.match(/[\p{L}\p{N}]+/gu)?.filter((w) => w.length > 2 && !MATCH_STOPWORDS.has(w)) || []).map(softStem),
    ),
  ];

  const cix = catalogIndex(catalog);
  // Pure constraint query (e.g. "under $120 in size 10") with no remaining category words:
  if (!words.length) {
    if (!hasConstraints) return none;
    const filtered: Array<{ item: CatalogItem; priceNum: number }> = [];
    for (let i = 0; i < catalog.length; i++) {
      const item = catalog[i];
      if (item.kind !== "product") continue;
      const ix = cix.indexes[i];
      if (!passesConstraints(item, ix)) continue;
      filtered.push({ item, priceNum: ix.priceNum });
    }
    if (!filtered.length) return none;
    filtered.sort((a, b) => (minPrice && !maxPrice ? b.priceNum - a.priceNum : a.priceNum - b.priceNum));
    return { items: filtered.slice(0, limit).map((x) => x.item), strength: "strong" };
  }

  // Other words for the same thing, used only when the shop's own word is not in the question.
  const alt = [...new Set(words.flatMap((w) => SYNONYMS.get(w) || []))].filter((w) => !words.includes(w));
  const cheaperAsked = /\b(cheap|cheaper|affordable|budget|under|less)\b/i.test(question);

  const scored: Array<{ item: CatalogItem; score: number; titleHits: number; exactAllTitle: boolean }> = [];
  // Only products that use a question word (or another word for it) can score at all.
  const candidates = new Set<number>();
  for (const w of [...words, ...alt]) for (const i of cix.byWord.get(w) || []) candidates.add(i);
  for (const i of [...candidates].sort((x, y) => x - y)) {
    const item = catalog[i];
    const ix = cix.indexes[i];
    if (!passesConstraints(item, ix)) continue;
    const { titleTokens, detailTokens, baseList } = ix;
    let titleHits = 0;
    let detailOnlyHits = 0;
    for (const w of words) {
      if (titleTokens.has(w)) titleHits++;
      else if (detailTokens.has(w)) detailOnlyHits++;
    }
    let altTitleHits = 0;
    for (const w of alt) if (titleTokens.has(w)) altTitleHits++;
    if (titleHits + detailOnlyHits + altTitleHits === 0) continue;

    let covered = 0;
    let allTitleWordsMatched = titleTokens.size > 0;
    for (const t of titleTokens) {
      if (words.includes(t) || alt.includes(t)) covered++;
      else if (!(t.length <= 2 || MATCH_STOPWORDS.has(t))) allTitleWordsMatched = false;
    }
    const titleCoverage = titleTokens.size ? (titleHits + 0.8 * altTitleHits) / titleTokens.size : 0;
    const cheaper = cheaperAsked && ix.priceNum > 0 ? 1 / (ix.priceNum + 1) : 0;
    // Title words side by side in the question ("no show socks") beat one shared word ("socks").
    const run = longestRun(baseList, allWords);
    const runBonus = run >= 2 ? 1.5 * run : 0;
    // Tiny tie-breaker when relevance is identical: prefer items with a verified image.
    const imageTieBreak = item.image ? 0.02 : 0;
    const score =
      titleHits * 2.2 +
      altTitleHits * 1.8 +
      detailOnlyHits * 0.9 +
      titleCoverage * 1.2 +
      (allTitleWordsMatched && covered > 0 ? 3.0 : 0) +
      runBonus +
      cheaper +
      imageTieBreak;
    scored.push({ item, score, titleHits: titleHits + altTitleHits, exactAllTitle: allTitleWordsMatched && covered > 0 });
  }
  if (!scored.length) return none;
  scored.sort((a, b) => b.score - a.score);

  // If one or more items matched every word of their title, keep only those exact matches.
  const exactAll = scored.filter((x) => x.exactAllTitle);
  if (exactAll.length) return { items: exactAll.slice(0, limit).map((x) => x.item), strength: "exact" };

  // Keep only items close to the best match so a named product doesn't drag in unrelated ones.
  const best = scored[0].score;
  const threshold = scored[0].titleHits >= 2 ? 0.72 : 0.6;
  const close = scored.filter((x) => x.score >= best * threshold);
  // Different products before more colours of the same one: "socks" shows the Ankle, Crew and
  // No Show socks, not three colours of the Ankle Sock.
  const baseOf = (c: CatalogItem) => itemIndex(c).baseList.join(" ");
  const seenBase = new Set<string>();
  const distinct = close.filter((x) => {
    const b = baseOf(x.item);
    if (seenBase.has(b)) return false;
    seenBase.add(b);
    return true;
  });
  const items = [...distinct, ...close.filter((x) => !distinct.includes(x))]
    .slice(0, limit)
    .map((x) => x.item);
  // A title word matched (the shop's own word or another word for it): a clear match.
  return { items, strength: scored[0].titleHits > 0 ? "strong" : "weak" };
}

function canonicalCatalogKey(item: CatalogItem): string {
  const raw = item.url || item.id;
  try {
    const u = new URL(raw);
    const cleanPath = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `${item.kind}:${u.origin.toLowerCase()}${cleanPath}`;
  } catch {
    return `${item.kind}:${raw.replace(/\/+$/, "").toLowerCase()}`;
  }
}

export function mergeCatalog(existing: CatalogItem[], next: CatalogItem[]) {
  const map = new Map<string, CatalogItem>();
  for (const raw of [...existing, ...next]) {
    const item = { ...raw, title: stripSiteSuffix(raw.title) };
    const key = canonicalCatalogKey(item);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }
    // Never overwrite a verified image, price, stock status, or variant_id with null/empty.
    map.set(key, {
      ...prev,
      ...item,
      id: prev.id || item.id,
      title: item.title || prev.title,
      url: item.url || prev.url,
      image: item.image || prev.image || null,
      price: item.price || prev.price || null,
      price_raw: item.price_raw || prev.price_raw || null,
      variant: item.variant || prev.variant || null,
      description:
        (item.description?.length || 0) >= (prev.description?.length || 0)
          ? item.description || prev.description || null
          : prev.description || item.description || null,
      available:
        typeof item.available === "boolean"
          ? item.available
          : prev.available,
      sold_out_options:
        item.sold_out_options !== undefined && item.sold_out_options !== null
          ? item.sold_out_options
          : prev.sold_out_options,
      variant_id: item.variant_id || prev.variant_id || null,
    });
  }
  return [...map.values()].slice(0, 1000);
}

const PRICE_WORDS = new Set(
  "cheapest cheaper cheap lowest least lower expensive priciest highest most dearest under below less than over above more max maximum budget item items product products thing things one ones do you have sell what which how many much price prices cost costs your the a an is are of in for size sizes stock available".split(" "),
);

/**
 * Questions about the whole catalogue: cheapest, most expensive, under / over a price, how many.
 * Answered straight from the product list so the numbers are exact, respecting requested
 * variant options (size/colour) and in-stock status. Returns null when it is not such a question.
 */
export function answerCatalogQuery(
  question: string,
  catalog: CatalogItem[],
): { content: string; items: CatalogItem[] } | null {
  const q = question.toLowerCase();
  // Only questions about the cheapest, priciest, a price limit or a count: decide that first.
  if (!/\b(cheapest|lowest|least expensive|most affordable|most expensive|priciest|highest|dearest|under|below|less than|cheaper than|up to|max|over|above|more than|how many)\b/.test(q))
    return null;
  const products = catalog.filter((c) => c.kind === "product");
  if (!products.length) return null;
  // Pre-parsed numeric price via itemIndex (zero prices are placeholders, not real offers).
  const priceOf = (c: CatalogItem) => itemIndex(c).priceNum;
  const priced = products.filter((c) => priceOf(c) > 0);
  const giftCard = (c: CatalogItem) => /\bgift ?card\b/i.test(c.title);
  const wantsGift = /\bgift\b/.test(q);
  const cheapest = /\b(cheapest|lowest[- ]priced?|least expensive|most affordable)\b/.test(q);
  const priciest = /\b(most expensive|priciest|highest[- ]priced?|dearest)\b/.test(q);
  const limit = q.match(/\b(under|below|less than|cheaper than|up to|max(?:imum)?)\s*[$£€]?\s*(\d+(?:[.,]\d+)?)/);
  const above = q.match(/\b(over|above|more than)\s*[$£€]?\s*(\d+(?:[.,]\d+)?)/);
  const count = /\bhow many (products|items|things)\b/.test(q);
  if (!cheapest && !priciest && !limit && !above && !count) return null;

  const constraints = extractQueryConstraints(question);
  const { option, colour, inStockOnly } = constraints;

  // Narrow to a kind of product when the question names one ("cheapest snowboard", "running shoes").
  const stripped = stripConstraintPhrases(question).toLowerCase();
  const terms = (stripped.match(/[\p{L}\p{N}]+/gu) || [])
    .filter((w) => w.length > 2 && !PRICE_WORDS.has(w) && !/^\d/.test(w))
    .map(softStem);
  const termWithAlts = terms.map((t) => [t, ...(SYNONYMS.get(t) || [])]);

  const narrow = (list: CatalogItem[]) => {
    let out = list;
    if (terms.length) {
      const hit = out
        .filter((c) => wantsGift || !giftCard(c))
        .filter((c) => {
          const ix = itemIndex(c);
          return termWithAlts.some((group) =>
            group.some((t) => ix.titleTokens.has(t) || ix.detailTokens.has(t)),
          );
        });
      if (hit.length) out = hit;
    }
    if (colour) {
      out = out.filter((c) => {
        const ix = itemIndex(c);
        if (ix.optionStock.size > 0 && ix.optionStock.get(colour) === false) return false;
        return `${c.title} ${c.variant || ""} ${c.description || ""}`.toLowerCase().includes(colour);
      });
    }
    if (inStockOnly) out = out.filter((c) => c.available !== false);
    if (option) out = out.filter((c) => matchesVariantConstraint(c, option));
    return out;
  };
  const fmt = (c: CatalogItem) => (c.price ? `${c.title} (${c.price})` : c.title);
  const kind = terms.length && narrow(products).length !== products.length ? terms.join(" ") : "";
  const optLabel = option ? ` in size ${option.toUpperCase()}` : colour ? ` in ${colour}` : "";

  if (count) {
    const pool = narrow(products);
    return {
      content: `The shop lists ${pool.length} ${kind ? `${kind} ` : ""}${pool.length === 1 ? "product" : "products"}${optLabel}${pool.length ? `, for example ${pool.slice(0, 3).map(fmt).join(", ")}` : ""}.`,
      items: pool.slice(0, 3),
    };
  }
  const pool = narrow(priced);
  if (!pool.length) {
    if (option || colour) {
      return {
        content: `I couldn’t find ${kind ? `any in-stock ${kind}` : "anything in stock"}${optLabel} matching that right now.`,
        items: [],
      };
    }
    return null;
  }
  const asc = [...pool]
    .filter((c) => wantsGift || !giftCard(c) || pool.every(giftCard))
    .sort((a, b) => priceOf(a) - priceOf(b));
  const symbol = (asc[0]?.price || "").match(/^[^\d\s]+/)?.[0] || "";
  if (limit || above) {
    const n = Number((limit || above)![2].replace(",", "."));
    const hits = limit
      ? asc.filter((c) => priceOf(c) <= n)
      : asc.filter((c) => priceOf(c) >= n).reverse();
    const word = limit ? "under" : "over";
    if (!hits.length)
      return {
        content: `I couldn’t find ${kind ? `a ${kind}` : "anything"} ${word} ${symbol}${n}${optLabel} on the shop’s pages. The ${limit ? "lowest" : "highest"} price there${optLabel} is ${fmt(limit ? asc[0] : asc[asc.length - 1])}.`,
        items: [limit ? asc[0] : asc[asc.length - 1]],
      };
    return {
      content: `${hits.length} ${hits.length === 1 ? "item is" : "items are"} ${word} ${symbol}${n}${optLabel}: ${hits.slice(0, 5).map(fmt).join(", ")}${hits.length > 5 ? ", and more" : ""}.`,
      items: hits.slice(0, 3),
    };
  }
  const list = priciest ? [...asc].reverse() : asc;
  return {
    content: `The ${priciest ? "most expensive" : "cheapest"}${kind ? ` ${kind}` : ""}${optLabel} is ${fmt(list[0])}${list.length > 1 ? `. Next: ${list.slice(1, 3).map(fmt).join(", ")}` : ""}.`,
    items: list.slice(0, 3),
  };
}

/**
 * "What's the difference between X and Y?" / "Compare X and Y" / "X vs Y".
 * Side-by-side comparison strictly from stored catalog facts.
 */
export function compareProductsAnswer(
  question: string,
  catalog: CatalogItem[],
): { content: string; items: CatalogItem[] } | null {
  const match =
    question.match(/(?:difference between|compare)\s+(.+?)\s+(?:and|vs\.?|versus)\s+(.+?)[?.!]*$/i) ||
    question.match(/^(.+?)\s+(?:vs\.?|versus)\s+(.+?)[?.!]*$/i);
  if (!match) return null;
  const products = catalog.filter((c) => c.kind === "product");
  if (products.length < 2) return null;
  const left = matchCatalogItems(match[1].trim(), products, 1)[0];
  const right = matchCatalogItems(match[2].trim(), products, 2).find(
    (c) => !left || c.id !== left.id,
  );
  if (!left || !right) return null;
  const lineFor = (c: CatalogItem) => {
    const bits = [
      c.price ? c.price : null,
      c.variant ? `options: ${c.variant}` : null,
      c.available === false ? "currently sold out" : c.available ? "in stock" : null,
      c.description ? c.description.slice(0, 140) : null,
    ].filter(Boolean);
    return `${c.title}: ${bits.join(" — ")}.`;
  };
  return {
    content: `Here is how they compare from our catalog:\n- ${lineFor(left)}\n- ${lineFor(right)}`,
    items: [left, right],
  };
}

/**
 * "Is the Sage Parka in stock?" answered from the store's own product data, with the date it
 * was last checked. Offers restock email capture when out of stock.
 */
export function stockAnswer(
  question: string,
  catalog: CatalogItem[],
  checkedAt?: string | null,
) {
  if (!/\b(in stock|out of stock|sold out|back in stock|availab(le|ility))\b/i.test(question))
    return null;
  const products = catalog.filter((c) => c.kind === "product" && typeof c.available === "boolean");
  const [item] = matchCatalogItems(question, products, 1, { ignoreStockFilter: true });
  if (!item) return null;
  const when = checkedAt
    ? ` (checked ${new Date(checkedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })})`
    : "";
  const askedSoldOutVariant =
    item.sold_out_options
      ?.split(/,\s*/)
      .find((opt) =>
        new RegExp(`\\b${opt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(question),
      ) || null;
  const outOfStock = item.available === false || Boolean(askedSoldOutVariant);
  const content =
    item.available === false
      ? `${item.title} is sold out right now${when}.`
      : askedSoldOutVariant
        ? `${item.title} in ${askedSoldOutVariant} is sold out right now${when}.`
        : item.sold_out_options
          ? `${item.title} is in stock${when}. Sold out: ${item.sold_out_options}.`
          : `${item.title} is in stock${when}.`;
  return { item, content, outOfStock };
}


type WooProduct = {
  id?: number | string;
  name?: string;
  permalink?: string;
  short_description?: string;
  description?: string;
  is_in_stock?: boolean;
  images?: Array<{ src?: string | null }>;
  prices?: {
    price?: string;
    currency_minor_unit?: number;
    currency_symbol?: string;
    currency_code?: string;
  };
  attributes?: Array<{ name?: string; terms?: Array<{ name?: string }> }>;
  type?: string;
  is_purchasable?: boolean;
};

/**
 * WooCommerce's own add-to-cart link, for simple products that can be bought and are in stock.
 * Products with options (size, colour) need a choice first, so they link to their page instead.
 */
export function wooCartUrl(raw: Pick<WooProduct, "id" | "type" | "is_purchasable" | "is_in_stock">, origin: string) {
  if (raw.type !== "simple" || raw.is_purchasable === false || raw.is_in_stock === false) return null;
  const id = String(raw.id ?? "");
  if (!/^\d+$/.test(id)) return null;
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return `${u.origin}/?add-to-cart=${id}`;
  } catch {
    return null;
  }
}

/** Parses WooCommerce public Store API (/wp-json/wc/store/v1/products) into CatalogItems. */
export function parseWooProductsJson(
  payload: unknown,
  origin: string,
  fetchedAt = new Date().toISOString(),
): CatalogItem[] {
  if (!Array.isArray(payload)) return [];
  const items: CatalogItem[] = [];
  for (const raw of payload as WooProduct[]) {
    const title = stripSiteSuffix(
      String(raw?.name || "")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&#8211;/g, "-")
        .trim(),
    );
    if (!title || !raw?.id) continue;
    const minor = typeof raw.prices?.currency_minor_unit === "number" ? raw.prices.currency_minor_unit : 2;
    const rawInt = Number(raw.prices?.price);
    const amount = Number.isFinite(rawInt) && rawInt > 0 ? (rawInt / 10 ** minor).toFixed(minor) : null;
    const sym = (raw.prices?.currency_symbol || "").replace(/&#x?[0-9a-f]+;/gi, "").trim();
    const price =
      amount !== null
        ? sym && /^[$£€¥₹]$/.test(sym)
          ? `${sym}${amount}`
          : formatPrice(amount, raw.prices?.currency_code || sym || null)
        : null;
    const desc = String(raw.short_description || raw.description || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 280);
    const options = (raw.attributes || [])
      .flatMap((a) => (a.terms || []).map((t) => t.name || ""))
      .filter(Boolean)
      .slice(0, 8);
    let url = origin;
    try {
      url = raw.permalink ? new URL(raw.permalink, origin).href : origin;
    } catch {
      url = origin;
    }
    items.push({
      id: `woo-${raw.id}`,
      kind: "product",
      title,
      url,
      image: resolveProductImage(raw.images?.[0]?.src, origin),
      price,
      price_raw: amount,
      variant: options.length ? options.join(", ") : null,
      description: desc || null,
      fetched_at: fetchedAt,
      available: typeof raw.is_in_stock === "boolean" ? raw.is_in_stock : null,
      sold_out_options: null,
      variant_id: null,
      cart_url: wooCartUrl(raw, origin),
    });
  }
  return items;
}

/**
 * Guided Selling Quiz / Product Finder for broad shopping questions
 * ("help me choose", "gift ideas", "what should I buy", "recommend something").
 * Generates real budget chips from the shop's actual price distribution.
 */
export function guidedSellingReply(
  question: string,
  catalog: CatalogItem[],
): { content: string; items: CatalogItem[]; chips: string[] } | null {
  // Trailing "?" or "!" dropped, so "what do you recommend?" counts as a whole question.
  const q = question.trim().replace(/[\s?!.]+$/, "");
  if (
    !/\b(help me (?:choose|pick|decide|shop)|gift ideas?|looking for a gift|what should i (?:buy|get|order)|recommend something|not sure what to (?:buy|pick|get)|browse|best ?sellers?|show me (?:something|anything|what you have|your (?:products|stuff|range))|something nice|what do you (?:have|recommend)$|what(?:'|’)?s popular|any recommendations?|surprise me|new arrivals|what(?:'|’)?s new|what do you (?:sell|offer|stock|carry)|what (?:products|items|things) do you)\b/i.test(
      q,
    )
  ) {
    return null;
  }
  const products = catalog.filter(
    (c) => c.kind === "product" && c.available !== false,
  );
  if (products.length < 2) return null;
  const priceOf = (c: CatalogItem) =>
    Number(String(c.price_raw ?? c.price ?? "").replace(/[^0-9.]/g, ""));
  const priced = products
    .filter((c) => priceOf(c) > 0)
    .sort((a, b) => priceOf(a) - priceOf(b));
  const symbol = (priced[0]?.price || "").match(/^[^\d\s]+/)?.[0] || "";
  const chips: string[] = [];
  if (priced.length >= 2) {
    const mid = priceOf(priced[Math.floor(priced.length / 2)]);
    const lowTier = Math.max(5, Math.ceil(mid / 5) * 5);
    const highTier = Math.max(lowTier + 10, Math.ceil((priceOf(priced[priced.length - 1]) * 0.8) / 5) * 5);
    chips.push(`Under ${symbol}${lowTier}`);
    if (highTier > lowTier) chips.push(`Under ${symbol}${highTier}`);
  }
  chips.push("Cheaper options", "Show more");
  // Real offers first: priced, not a gift card, with a photo when there is one.
  const real = products.filter((c) => priceOf(c) > 0 && !/\bgift ?cards?\b/i.test(c.title));
  const picks = [...(real.length >= 2 ? real : products)]
    .sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)))
    .slice(0, 3);
  const list = picks.map((c) => (c.price ? `${c.title} (${c.price})` : c.title)).join(", ");
  return {
    content: `Happy to help you pick something out. A few to start with: ${list}. Do you have a budget in mind, or is this for a specific occasion?`,
    items: picks,
    chips: chips.slice(0, 4),
  };
}

const FINDER_INTENT =
  /\b(do you (?:have|sell|carry|stock|make|offer|do)|have you got|got any|(?:i(?:'|’)?m|i am) looking for|looking for|searching for|i (?:want|need|would like)|i(?:'|’)d like|show me|can i (?:buy|get|order)|where can i (?:buy|find|get)|price of|how much (?:is|are|for|does|do)|what(?:'|’)?s the price|what is the price|buy|shop for|any)\b/i;
/** Questions about details, policies or comparisons: these need the pages (or the model). */
const FINDER_DETAIL =
  /\b(sizes?|sizing|fits?|fitting|material|made (?:of|from|in)|fabric|wash|washing|care|clean|ingredients?|difference|compare|vs\.?|versus|better|return|refund|exchange|ship|shipping|deliver|delivery|warranty|discount|coupon|code|when|why|how (?:do|does|long|to|many)|in stock|stock|available|availability|restock|back in|weight|weighs?|heavy|light(?:weight)?|battery|waterproof|dimensions?|length|width|height|review|reviews|rating|order|track|tracking)\b/i;
/** Seasons and occasions: fine to leave out of a match, product titles rarely name them. */
const OCCASION_WORDS = new Set(
  "winter summer spring autumn fall holiday holidays party wedding work office everyday daily weekend travel christmas birthday".split(" ").map(softStem),
);
/** Asking words, not product words ("do you have", "looking for", "please"). */
const FINDER_FILLER = new Set(
  "have sell carry stock make offer got any looking look searching search want need would like show buy order shop find where much price cost please one ones something thing things kind type sort good nice".split(" "),
);
const COLOURS =
  /\b(black|white|red|blue|navy|green|grey|gray|pink|purple|yellow|orange|brown|beige|cream|tan|olive|sage|ivory|gold|silver|burgundy|khaki|teal)\b/gi;

/**
 * "Do you have a denim jacket?", "hoodie", "how much is the Oxford Shirt?", "jumpers":
 * answered straight from the product list with the product cards, no model call, so the
 * shopper sees the right product at once. Null when the question asks about details (size,
 * material, delivery), names a colour no matching product has, or no product clearly matches.
 */
export function productFinderAnswer(
  question: string,
  catalog: CatalogItem[],
): { content: string; items: CatalogItem[]; chips: string[] } | null {
  const q = question.trim();
  if (!q || q.length > 140 || FINDER_DETAIL.test(q)) return null;
  // The shop buying, fixing or renting ("do you buy used bikes?") is not a shopper buying.
  if (/\b(?:do|can|will) you (?:buy|accept|take|repair|fix|service|rent|hire|lease|trade|swap|recycle|collect|install|deliver)\b|\b(?:used|second[- ]hand|trade[- ]in|rental|repair)\b/i.test(q)) return null;
  const words = q.match(/[\p{L}\p{N}']+/gu) || [];
  // A short phrase on its own ("red top", "hoodies") is a product search; longer questions
  // need one of the asking phrases.
  if (!(words.length <= 4 || FINDER_INTENT.test(q))) return null;
  const wantsGiftCard = /\bgift ?cards?\b/i.test(q);
  // The whole catalog is searched (its lookups are cached); gift cards and other kinds are
  // dropped from the results afterwards.
  const match = findProducts(q, catalog, 8);
  if (match.strength !== "exact" && match.strength !== "strong") return null;
  let items = match.items
    .filter((c) => (c.kind === "product" || c.kind === "service") && (wantsGiftCard || !/\bgift ?cards?\b/i.test(c.title)))
    .slice(0, 3);
  // A colour the shopper asked for must be on the product, or we would be guessing.
  const colours = [...new Set((q.match(COLOURS) || []).map((c) => c.toLowerCase()))];
  if (colours.length) {
    items = items.filter((c) => {
      const hay = `${c.title} ${c.variant || ""}`.toLowerCase();
      return colours.every((col) => hay.includes(col));
    });
  }
  if (!items.length) return null;
  // The products must cover every word asked: "electric bikes" is not "bikes", and "wholesale
  // espresso machine servicing" is not an espresso. Only season and occasion words ("a coat for
  // winter") may be missing, since product titles rarely say them.
  const have = new Set<string>();
  for (const c of items) {
    const ix = itemIndex(c);
    for (const w of [...ix.titleTokens, ...ix.detailTokens]) {
      have.add(w);
      for (const syn of SYNONYMS.get(w) || []) have.add(syn);
    }
  }
  const asked = [
    ...new Set(
      (shopperWords(q).match(/[\p{L}\p{N}]+/gu) || [])
        .filter((w) => w.length > 2 && !MATCH_STOPWORDS.has(w) && !FINDER_FILLER.has(w) && !/^\d+$/.test(w))
        .map(softStem),
    ),
  ];
  const missing = asked.filter((w) => !have.has(w) && !colours.includes(w) && !OCCASION_WORDS.has(w));
  if (missing.length) return null;
  // "Do you offer gift wrapping?" is about the thing itself: a pair of socks tagged "gift wrap"
  // is not a yes. Asking for something by name needs that name in a product's title; "do you
  // have anything for dry skin?" can still be answered from descriptions.
  if (/^\s*(?:do|does|can)\s+(?:you|they)\s+(?:sell|have|carry|stock|offer)\b/i.test(q) && !/\b(?:anything|something|for)\b/i.test(q)) {
    const named = new Set<string>();
    for (const c of items)
      for (const w of itemIndex(c).titleTokens) {
        named.add(w);
        for (const syn of SYNONYMS.get(w) || []) named.add(syn);
      }
    if (asked.some((w) => !named.has(w) && !colours.includes(w) && !OCCASION_WORDS.has(w))) return null;
  }

  const fmt = (c: CatalogItem) => (c.price ? `${c.title} (${c.price})` : c.title);
  const service = items.every((c) => c.kind === "service");
  const askedPrice = /\b(how much|price|cost)\b/i.test(q);
  if (items.length === 1) {
    const item = items[0];
    const first = (item.description || "").split(/(?<=[.!?])\s/)[0]?.trim() || "";
    // Skip descriptions that only repeat the title or are longer than a glance.
    const about =
      first && first.length <= 160 && !first.toLowerCase().includes(item.title.toLowerCase()) ? first : "";
    const lead = askedPrice && item.price
      ? `${item.title} is ${item.price}.`
      : service
        ? `Yes, we offer ${item.title}${item.price ? ` (${item.price})` : ""}.`
        : `Yes, we have the ${item.title}${item.price ? ` for ${item.price}` : ""}.`;
    const stock = item.available === false ? " It’s sold out right now." : "";
    return {
      content: [lead, about].filter(Boolean).join(" ") + stock,
      items,
      chips: ["Similar", "Cheaper options", service ? "Request a visit" : "Show more"],
    };
  }
  const list = items.map(fmt);
  const joined = `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  return {
    content: service
      ? `We offer ${joined}. Which one would you like?`
      : `Yes, here are ${items.length} we have: ${joined}. Want me to narrow it down by size, colour or budget?`,
    items,
    chips: ["Show more", "Cheaper options", service ? "Request a visit" : "Similar"],
  };
}
