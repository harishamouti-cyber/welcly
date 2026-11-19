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
  images?: Array<string | { src?: string }>;
  options?: { name?: string; values?: string[] }[];
  variants?: {
    title?: string;
    price?: string;
    compare_at_price?: string;
    available?: boolean;
    option1?: string;
    option2?: string;
    option3?: string;
  }[];
};

function firstImage(product: ShopifyProduct): string | null {
  const featured =
    typeof product.featured_image === "string"
      ? product.featured_image
      : product.featured_image?.src;
  if (featured) return absoluteHttp(featured);
  for (const image of product.images || []) {
    const src = typeof image === "string" ? image : image?.src;
    if (src) return absoluteHttp(src);
  }
  return null;
}

function absoluteHttp(src: string) {
  if (!src) return null;
  if (src.startsWith("//")) return `https:${src}`;
  if (/^https?:\/\//i.test(src)) return src;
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

function money(price?: string | null) {
  if (!price || price === "0" || price === "0.00") return null;
  const n = Number(price);
  if (!Number.isFinite(n)) return `$${price}`;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(n);
}

export function shopifyProductToItem(
  product: ShopifyProduct,
  origin: string,
  fetchedAt: string,
): CatalogItem | null {
  const line = productLine(product as Parameters<typeof productLine>[0]);
  if (!line || !product.title) return null;
  const handle = product.handle?.trim();
  const url = handle
    ? new URL(`/products/${handle}`, origin).href
    : new URL("/", origin).href;
  const priceRaw = product.variants?.find((v) => v.price)?.price || null;
  return {
    id: String(product.id || handle || product.title),
    kind: "product",
    title: product.title.trim().slice(0, 120),
    url,
    image: firstImage(product),
    price: money(priceRaw),
    price_raw: priceRaw,
    variant: variantLabel(product),
    description: line.replace(/^Product:\s*/i, "").slice(0, 220),
    fetched_at: fetchedAt,
  };
}

export function catalogTextFromItems(items: CatalogItem[]) {
  return items
    .filter((item) => item.kind === "product")
    .map((item) => {
      const bits = [
        item.title,
        item.variant ? `options ${item.variant}` : "",
        item.price_raw ? `price $${item.price_raw}` : item.price || "",
        item.description || "",
      ]
        .filter(Boolean)
        .join(", ");
      return `Product: ${bits}.`;
    })
    .join("\n")
    .slice(0, 48000);
}

export function parseShopifyProductsJson(
  payload: unknown,
  origin: string,
  fetchedAt = new Date().toISOString(),
): CatalogItem[] {
  const products = (payload as { products?: ShopifyProduct[] })?.products || [];
  const out: CatalogItem[] = [];
  const seen = new Set<string>();
  for (const product of products) {
    const item = shopifyProductToItem(product, origin, fetchedAt);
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

function offerPrice(node: Record<string, unknown>): string | null {
  const offers = node.offers;
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  for (const offer of list) {
    if (!offer || typeof offer !== "object") continue;
    const price = (offer as { price?: string | number }).price;
    if (price != null && String(price) !== "") return String(price);
  }
  return null;
}

function imageOf(node: Record<string, unknown>): string | null {
  const image = node.image;
  if (typeof image === "string") return absoluteHttp(image);
  if (Array.isArray(image) && typeof image[0] === "string")
    return absoluteHttp(image[0]);
  if (image && typeof image === "object" && "url" in image)
    return absoluteHttp(String((image as { url?: string }).url || ""));
  return null;
}

export function extractJsonLdCatalog(
  html: string,
  pageUrl: string,
  fetchedAt = new Date().toISOString(),
): CatalogItem[] {
  const origin = new URL(pageUrl).origin;
  const items: CatalogItem[] = [];
  for (const node of jsonLdNodes(html)) {
    const types = typeOf(node).map((t) => t.toLowerCase());
    const name = String(node.name || "").trim();
    if (!name) continue;
    const priceRaw = offerPrice(node);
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
        image: imageOf(node),
        price: money(priceRaw),
        price_raw: priceRaw,
        variant: null,
        description: String(node.description || "").slice(0, 220) || null,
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
        image: imageOf(node),
        price: money(priceRaw),
        price_raw: priceRaw,
        variant: null,
        description: String(node.description || "").slice(0, 220) || null,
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
  const image = absoluteHttp(prop("og:image"));
  const amount =
    prop("product:price:amount") ||
    prop("og:price:amount") ||
    "";
  const currency =
    prop("product:price:currency") || prop("og:price:currency") || "USD";
  if (!title) return null;
  if (!type.includes("product") && !amount && !/\/products?\//i.test(pageUrl))
    return null;
  const price =
    amount && Number.isFinite(Number(amount))
      ? new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: currency.length === 3 ? currency : "USD",
        }).format(Number(amount))
      : amount
        ? `$${amount}`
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

export function matchCatalogItems(
  question: string,
  catalog: CatalogItem[],
  limit = 3,
): CatalogItem[] {
  if (!catalog.length) return [];
  const q = question.toLowerCase();
  const words = (
    q.match(/[\p{L}\p{N}]+/gu)?.filter((w) => w.length > 2 && !MATCH_STOPWORDS.has(w)) || []
  ).map(softStem);
  if (!words.length) return [];
  const scored = catalog
    .map((item) => {
      const hay = softStem(
        `${item.title} ${item.variant || ""} ${item.description || ""}`,
      );
      const hayWords = new Set(
        (hay.match(/[\p{L}\p{N}]+/gu) || []).map(softStem),
      );
      const hits = words.filter((w) => hayWords.has(w) || hay.includes(w)).length;
      const titleHit = words.some((w) =>
        softStem(item.title).includes(w),
      );
      const cheaper =
        /\b(cheap|cheaper|affordable|budget|under|less)\b/i.test(question) &&
        item.price_raw
          ? 1 / (Number(item.price_raw) + 1)
          : 0;
      return {
        item,
        score: hits + (titleHit ? 1.5 : 0) + cheaper,
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  // Keep only items close to the best match, so one named product doesn't drag in unrelated ones.
  const best = scored[0]?.score ?? 0;
  return scored
    .filter((x) => x.score >= best * 0.6)
    .slice(0, limit)
    .map((x) => x.item);
}

export function mergeCatalog(existing: CatalogItem[], next: CatalogItem[]) {
  const map = new Map<string, CatalogItem>();
  for (const raw of [...existing, ...next]) {
    const item = { ...raw, title: stripSiteSuffix(raw.title) };
    const key = `${item.kind}:${item.url || item.id}`.toLowerCase();
    map.set(key, item);
  }
  return [...map.values()].slice(0, 400);
}
