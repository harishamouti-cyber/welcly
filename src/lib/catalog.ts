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
  };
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
} {
  const offers = node.offers;
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  for (const offer of list) {
    if (!offer || typeof offer !== "object") continue;
    const rec = offer as { price?: string | number; lowPrice?: string | number; priceCurrency?: string };
    const price = rec.price ?? rec.lowPrice;
    if (price != null && String(price) !== "") {
      const currency =
        typeof rec.priceCurrency === "string" && /^[A-Z]{3}$/i.test(rec.priceCurrency.trim())
          ? rec.priceCurrency.trim().toUpperCase()
          : null;
      return { price: String(price), currency };
    }
  }
  return { price: null, currency: null };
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

  // Sort longest titles first so "Classic Leather Boot - Black" matches before "Classic Leather Boot".
  const ranked = [...catalog]
    .map((item) => ({ item, norm: normalizePhrase(stripSiteSuffix(item.title)) }))
    .filter((x) => x.norm.length >= 3)
    .sort((a, b) => b.norm.length - a.norm.length);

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

export function matchCatalogItems(
  question: string,
  catalog: CatalogItem[],
  limit = 3,
): CatalogItem[] {
  if (!catalog.length) return [];
  const normQ = normalizePhrase(question);

  // 1. Exact full product title or URL handle match wins cleanly — never drags in wrong products.
  const exactTitleHits = findMentionedCatalogItems(question, catalog, limit);
  if (exactTitleHits.length) return exactTitleHits;

  const slugHits = catalog.filter((item) => {
    const slug = slugFromUrl(item.url);
    return slug.length >= 4 && hasExactPhrase(normQ, slug);
  });
  if (slugHits.length) return slugHits.slice(0, limit);

  // 2. Whole-word stemmed scoring (no substring collisions like "tea" inside "steam").
  const words = [
    ...new Set(
      (
        question
          .toLowerCase()
          .match(/[\p{L}\p{N}]+/gu)
          ?.filter((w) => w.length > 2 && !MATCH_STOPWORDS.has(w)) || []
      ).map(softStem),
    ),
  ];
  if (!words.length) return [];

  const scored = catalog
    .map((item) => {
      const titleTokens = new Set(wordTokenList(stripSiteSuffix(item.title)));
      const detailTokens = new Set(
        wordTokenList(`${item.variant || ""} ${item.description || ""}`),
      );
      const titleHits = words.filter((w) => titleTokens.has(w)).length;
      const detailOnlyHits = words.filter(
        (w) => !titleTokens.has(w) && detailTokens.has(w),
      ).length;
      const totalHits = titleHits + detailOnlyHits;
      if (totalHits === 0) return { item, score: 0, titleHits, exactAllTitle: false };

      const allTitleWordsMatched =
        titleTokens.size > 0 &&
        [...titleTokens].every(
          (t) => t.length <= 2 || MATCH_STOPWORDS.has(t) || words.includes(t),
        );
      const titleCoverage = titleTokens.size ? titleHits / titleTokens.size : 0;
      const cheaper =
        /\b(cheap|cheaper|affordable|budget|under|less)\b/i.test(question) &&
        item.price_raw
          ? 1 / (Number(item.price_raw) + 1)
          : 0;
      // Tiny tie-breaker when relevance is identical: prefer items with a verified image.
      const imageTieBreak = item.image ? 0.02 : 0;
      const score =
        titleHits * 2.2 +
        detailOnlyHits * 0.9 +
        titleCoverage * 1.2 +
        (allTitleWordsMatched ? 3.0 : 0) +
        cheaper +
        imageTieBreak;
      return { item, score, titleHits, exactAllTitle: allTitleWordsMatched };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) return [];

  // If one or more items matched every word of their title, keep only those exact matches.
  const exactAll = scored.filter((x) => x.exactAllTitle);
  if (exactAll.length) {
    return exactAll.slice(0, limit).map((x) => x.item);
  }

  // Keep only items close to the best match so a named product doesn't drag in unrelated ones.
  const best = scored[0].score;
  const threshold = scored[0].titleHits >= 2 ? 0.72 : 0.6;
  return scored
    .filter((x) => x.score >= best * threshold)
    .slice(0, limit)
    .map((x) => x.item);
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
  "cheapest cheaper cheap lowest least lower expensive priciest highest most dearest under below less than over above more max maximum budget item items product products thing things one ones do you have sell what which how many much price prices cost costs your the a an is are of in for".split(" "),
);

/**
 * Questions about the whole catalogue: cheapest, most expensive, under / over a price, how many.
 * Answered straight from the product list so the numbers are exact. Returns null when it is not such a question.
 */
export function answerCatalogQuery(
  question: string,
  catalog: CatalogItem[],
): { content: string; items: CatalogItem[] } | null {
  const q = question.toLowerCase();
  const products = catalog.filter((c) => c.kind === "product");
  if (!products.length) return null;
  // "2,629.95" → 2629.95. Zero prices are placeholders, not real offers.
  const priceOf = (c: CatalogItem) =>
    Number(String(c.price_raw ?? c.price ?? "").replace(/[^0-9.]/g, ""));
  const priced = products.filter((c) => priceOf(c) > 0);
  const giftCard = (c: CatalogItem) => /\bgift ?card\b/i.test(c.title);
  const wantsGift = /\bgift\b/.test(q);
  const cheapest = /\b(cheapest|lowest[- ]priced?|least expensive|most affordable)\b/.test(q);
  const priciest = /\b(most expensive|priciest|highest[- ]priced?|dearest)\b/.test(q);
  const limit = q.match(/\b(under|below|less than|cheaper than|up to|max(?:imum)?)\s*[$£€]?\s*(\d+(?:[.,]\d+)?)/);
  const above = q.match(/\b(over|above|more than)\s*[$£€]?\s*(\d+(?:[.,]\d+)?)/);
  const count = /\bhow many (products|items|things)\b/.test(q);
  if (!cheapest && !priciest && !limit && !above && !count) return null;

  // Narrow to a kind of product when the question names one ("cheapest snowboard").
  const terms = (q.match(/[\p{L}\p{N}]+/gu) || [])
    .filter((w) => w.length > 2 && !PRICE_WORDS.has(w) && !/^\d/.test(w))
    .map(softStem);
  const narrow = (list: CatalogItem[]) => {
    if (!terms.length) return list;
    const hit = list.filter((c) => (wantsGift || !giftCard(c))).filter((c) => {
      const hay = softStem(`${c.title} ${c.description || ""}`.toLowerCase());
      return terms.some((t) => hay.includes(t));
    });
    return hit.length ? hit : list;
  };
  const fmt = (c: CatalogItem) => (c.price ? `${c.title} (${c.price})` : c.title);
  const kind = terms.length && narrow(products).length !== products.length ? terms.join(" ") : "";

  if (count) {
    const pool = narrow(products);
    return {
      content: `The shop lists ${pool.length} ${kind ? `${kind} ` : ""}${pool.length === 1 ? "product" : "products"}${pool.length ? `, for example ${pool.slice(0, 3).map(fmt).join(", ")}` : ""}.`,
      items: pool.slice(0, 3),
    };
  }
  const pool = narrow(priced);
  if (!pool.length) return null;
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
        content: `I couldn’t find ${kind ? `a ${kind}` : "anything"} ${word} ${symbol}${n} on the shop’s pages. The ${limit ? "lowest" : "highest"} price there is ${fmt(limit ? asc[0] : asc[asc.length - 1])}.`,
        items: [limit ? asc[0] : asc[asc.length - 1]],
      };
    return {
      content: `${hits.length} ${hits.length === 1 ? "item is" : "items are"} ${word} ${symbol}${n}: ${hits.slice(0, 5).map(fmt).join(", ")}${hits.length > 5 ? ", and more" : ""}.`,
      items: hits.slice(0, 3),
    };
  }
  const list = priciest ? [...asc].reverse() : asc;
  return {
    content: `The ${priciest ? "most expensive" : "cheapest"}${kind ? ` ${kind}` : ""} is ${fmt(list[0])}${list.length > 1 ? `. Next: ${list.slice(1, 3).map(fmt).join(", ")}` : ""}.`,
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
  const [item] = matchCatalogItems(question, products, 1);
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
  const q = question.trim();
  if (
    !/\b(help me (?:choose|pick|decide|shop)|gift ideas?|looking for a gift|what should i (?:buy|get|order)|recommend something|not sure what to (?:buy|pick|get)|browse|best ?sellers?)\b/i.test(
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
  const picks = products.slice(0, 3);
  const list = picks.map((c) => (c.price ? `${c.title} (${c.price})` : c.title)).join(", ");
  return {
    content: `Happy to help you pick something out. A few popular options from our catalog are ${list}. Do you have a budget in mind, or is this for a specific occasion?`,
    items: picks,
    chips: chips.slice(0, 4),
  };
}
