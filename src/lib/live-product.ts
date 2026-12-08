/**
 * Fast live stock & price lookup at answer time with 90-second SWR caching and in-flight
 * request deduplication. Supports:
 * - Shopify storefronts via /products/<handle>.js (variant availability + price in minor units)
 * - Any storefront publishing Schema.org Product / ProductGroup JSON-LD on its product page
 *
 * Falls back cleanly to stored CatalogItem data on timeout or error; never invents prices or stock.
 */
import { formatPrice } from "./catalog";
import type { CatalogItem, CatalogVariant } from "./types";

export type LiveVariant = {
  id: string;
  title: string;
  available: boolean;
  price: string | null;
  price_raw: string | null;
};

export type LiveProductSnapshot = {
  url: string;
  available: boolean | null;
  price: string | null;
  price_raw: string | null;
  variants: LiveVariant[];
  checked_at: string;
  source: "shopify_js" | "json_ld" | "stored";
};

export type LiveFetcher = (
  url: URL,
) => Promise<{
  ok: boolean;
  json?: () => Promise<unknown>;
  text?: () => Promise<string>;
}>;

export const LIVE_PRODUCT_TTL_MS = 90_000;
const MAX_CACHE_ENTRIES = 500;

const LIVE_CACHE = new Map<string, { at: number; value: LiveProductSnapshot }>();
const IN_FLIGHT = new Map<string, Promise<LiveProductSnapshot>>();

export function clearLiveProductCache() {
  LIVE_CACHE.clear();
  IN_FLIGHT.clear();
}

function inferCurrency(priceLabel: string | null | undefined): string | null {
  if (!priceLabel) return null;
  const s = priceLabel.trim();
  const iso = s.match(/^([A-Z]{3})\s+[\d.,]/) || s.match(/[\d.,]\s+([A-Z]{3})$/);
  if (iso?.[1]) return iso[1].toUpperCase();
  if (/^CA\$/i.test(s)) return "CAD";
  if (/^A\$/i.test(s)) return "AUD";
  if (/^NZ\$/i.test(s)) return "NZD";
  if (/^HK\$/i.test(s)) return "HKD";
  if (/^S\$/i.test(s)) return "SGD";
  if (/^MX\$/i.test(s)) return "MXN";
  if (/^R\$/i.test(s)) return "BRL";
  if (/^£/.test(s)) return "GBP";
  if (/^€/.test(s)) return "EUR";
  if (/^\$|^US\$/i.test(s)) return "USD";
  if (/^¥/.test(s)) return "JPY";
  if (/^₹/.test(s)) return "INR";
  return null;
}

/** Shopify /products/<handle>.js encodes prices as integer cents (e.g. 4000 -> "40.00"). */
function parseShopifyJsPrice(raw: unknown, currency: string | null): { price: string | null; price_raw: string | null } {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    const major = Number.isInteger(raw) ? (raw / 100).toFixed(2) : raw.toFixed(2);
    return { price: formatPrice(major, currency), price_raw: major };
  }
  if (typeof raw === "string" && raw.trim()) {
    const cleaned = raw.trim().replace(/,/g, "");
    const n = Number(cleaned);
    if (Number.isFinite(n) && n > 0) {
      const major = n.toFixed(2);
      return { price: formatPrice(major, currency), price_raw: major };
    }
  }
  return { price: null, price_raw: null };
}

function storedSnapshot(product: CatalogItem): LiveProductSnapshot {
  const variants: LiveVariant[] = (product.variants || [])
    .filter((v): v is CatalogVariant & { available: boolean } => typeof v.available === "boolean")
    .map((v) => ({
      id: v.id,
      title: v.title,
      available: v.available,
      price: v.price,
      price_raw: v.price ? v.price.replace(/[^0-9.]/g, "") || null : null,
    }));
  return {
    url: product.url,
    available: product.available ?? null,
    price: product.price,
    price_raw: product.price_raw,
    variants,
    checked_at: product.fetched_at || new Date().toISOString(),
    source: "stored",
  };
}

/** Parses Schema.org Product / ProductGroup JSON-LD from product HTML for live price & stock. */
export function parseJsonLdLiveSnapshot(
  html: string,
  product: CatalogItem,
  nowIso = new Date().toISOString(),
): LiveProductSnapshot | null {
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const fallbackCurrency = inferCurrency(product.price);
  const variants: LiveVariant[] = [];
  let topPrice: string | null = null;
  let topRaw: string | null = null;
  let sawInStock = false;
  let sawOutOfStock = false;
  let matched = false;

  const parseAvail = (raw: unknown): boolean | null => {
    if (typeof raw !== "string") return null;
    if (/(?:InStock|OnlineOnly|InStoreOnly|LimitedAvailability)/i.test(raw)) return true;
    if (/(?:OutOfStock|SoldOut|Discontinued)/i.test(raw)) return false;
    return null;
  };

  const inspectOffers = (offersRaw: unknown, label?: string, idHint?: string) => {
    const list = Array.isArray(offersRaw) ? offersRaw : offersRaw ? [offersRaw] : [];
    for (const entry of list) {
      if (!entry || typeof entry !== "object") continue;
      const rec = entry as Record<string, unknown>;
      const avail = parseAvail(rec.availability);
      if (avail === true) sawInStock = true;
      else if (avail === false) sawOutOfStock = true;
      const pVal = rec.price ?? rec.lowPrice;
      const curr =
        typeof rec.priceCurrency === "string" && /^[A-Z]{3}$/i.test(rec.priceCurrency.trim())
          ? rec.priceCurrency.trim().toUpperCase()
          : fallbackCurrency;
      let formatted: string | null = null;
      let rawStr: string | null = null;
      if (pVal != null && String(pVal).trim() !== "") {
        const n = Number(String(pVal).replace(/,/g, "").trim());
        if (Number.isFinite(n) && n > 0) {
          rawStr = n.toFixed(2);
          formatted = formatPrice(rawStr, curr);
          if (!topPrice) {
            topPrice = formatted;
            topRaw = rawStr;
          }
        }
      }
      const offerLabel =
        label ||
        (typeof rec.name === "string" &&
        rec.name.trim() &&
        rec.name.trim().toLowerCase() !== product.title.trim().toLowerCase()
          ? rec.name.trim()
          : undefined);
      if (offerLabel && avail !== null) {
        variants.push({
          id: String(rec.sku || idHint || offerLabel),
          title: offerLabel,
          available: avail,
          price: formatted || topPrice,
          price_raw: rawStr || topRaw,
        });
      }
    }
  };

  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]) as unknown;
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length) {
        const node = queue.shift();
        if (!node || typeof node !== "object") continue;
        const rec = node as Record<string, unknown>;
        if (Array.isArray(rec["@graph"])) queue.push(...rec["@graph"]);
        const rawType = rec["@type"];
        const types = Array.isArray(rawType) ? rawType.map(String) : rawType ? [String(rawType)] : [];
        if (!types.some((t) => /^(?:https?:\/\/schema\.org\/)?product(?:group)?$/i.test(t.trim()))) {
          continue;
        }
        matched = true;
        inspectOffers(rec.offers);
        if (Array.isArray(rec.hasVariant)) {
          for (const v of rec.hasVariant) {
            if (!v || typeof v !== "object") continue;
            const vr = v as Record<string, unknown>;
            const optParts = [vr.color, vr.size, vr.name]
              .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
              .map((x) => x.trim());
            const label = optParts.slice(0, 2).join(" / ");
            inspectOffers(vr.offers, label || undefined, String(vr.sku || vr["@id"] || ""));
          }
        }
      }
    } catch {
      /* ignore invalid JSON-LD block */
    }
  }

  if (!matched) return null;
  const available = sawInStock ? true : sawOutOfStock ? false : null;
  if (available === null && !topPrice && !variants.length) return null;
  return {
    url: product.url,
    available,
    price: topPrice || product.price,
    price_raw: topRaw || product.price_raw,
    variants: variants.slice(0, 100),
    checked_at: nowIso,
    source: "json_ld",
  };
}

/**
 * Fetches live price and variant availability for a product with 90-second caching and
 * in-flight request deduplication. Falls back to stored catalog data on timeout/failure.
 */
export async function fetchLiveProduct(
  product: CatalogItem,
  fetcher: LiveFetcher,
  opts?: { ttlMs?: number; nowMs?: number; bypassCache?: boolean },
): Promise<LiveProductSnapshot> {
  const ttlMs = opts?.ttlMs ?? LIVE_PRODUCT_TTL_MS;
  const nowMs = opts?.nowMs ?? Date.now();
  const baseUrl = product.url.split(/[?#]/)[0].replace(/\/$/, "");
  const cacheKey = baseUrl.toLowerCase();

  if (!opts?.bypassCache) {
    const cached = LIVE_CACHE.get(cacheKey);
    if (cached && nowMs - cached.at < ttlMs) {
      return cached.value;
    }
    const inflight = IN_FLIGHT.get(cacheKey);
    if (inflight) return inflight;
  }

  const work = (async (): Promise<LiveProductSnapshot> => {
    const nowIso = new Date(nowMs).toISOString();
    const currency = inferCurrency(product.price);
    const isShopifyUrl = /\/products\/[^/?#]+/.test(baseUrl);

    // 1. Fast Shopify /products/<handle>.js endpoint (small JSON, includes every variant + price)
    if (isShopifyUrl && (product.variant_id || (product.variants && product.variants.length > 0))) {
      try {
        const res = await fetcher(new URL(`${baseUrl}.js`));
        if (res.ok && res.json) {
          const data = (await res.json()) as {
            available?: unknown;
            price?: unknown;
            variants?: Array<{
              id?: string | number;
              title?: unknown;
              available?: unknown;
              price?: unknown;
            }>;
          };
          const variants: LiveVariant[] = (data.variants || [])
            .filter((v) => typeof v.title === "string" && typeof v.available === "boolean")
            .slice(0, 100)
            .map((v) => {
              const p = parseShopifyJsPrice(v.price, currency);
              return {
                id: v.id != null ? String(v.id) : String(v.title),
                title: v.title as string,
                available: v.available as boolean,
                price: p.price || product.price,
                price_raw: p.price_raw || product.price_raw,
              };
            });
          const topPrice = parseShopifyJsPrice(data.price, currency);
          const firstVarPrice = variants.find((v) => v.price)?.price || null;
          const firstVarRaw = variants.find((v) => v.price_raw)?.price_raw || null;
          const available =
            typeof data.available === "boolean"
              ? data.available
              : variants.length
                ? variants.some((v) => v.available)
                : product.available ?? null;
          if (variants.length || typeof available === "boolean" || topPrice.price) {
            return {
              url: product.url,
              available,
              price: topPrice.price || firstVarPrice || product.price,
              price_raw: topPrice.price_raw || firstVarRaw || product.price_raw,
              variants,
              checked_at: nowIso,
              source: "shopify_js",
            };
          }
        }
      } catch {
        /* fall through to JSON-LD or stored data */
      }
    }

    // 2. Non-Shopify (or Shopify without .js): Schema.org Product JSON-LD on product page
    if (/^https?:\/\//i.test(product.url)) {
      try {
        const res = await fetcher(new URL(product.url));
        if (res.ok && res.text) {
          const html = (await res.text()).slice(0, 250_000);
          const parsed = parseJsonLdLiveSnapshot(html, product, nowIso);
          if (parsed) return parsed;
        }
      } catch {
        /* fall back to stored catalog item */
      }
    }

    return storedSnapshot(product);
  })();

  if (!opts?.bypassCache) {
    IN_FLIGHT.set(cacheKey, work);
  }
  try {
    const result = await work;
    if (!opts?.bypassCache && result.source !== "stored") {
      LIVE_CACHE.set(cacheKey, { at: nowMs, value: result });
      if (LIVE_CACHE.size > MAX_CACHE_ENTRIES) {
        LIVE_CACHE.delete(LIVE_CACHE.keys().next().value as string);
      }
    }
    return result;
  } finally {
    if (!opts?.bypassCache) {
      IN_FLIGHT.delete(cacheKey);
    }
  }
}

/** Returns a fresh CatalogItem overlaid with live price/stock/variants without mutating input. */
export function applyLiveSnapshot(
  product: CatalogItem,
  snap: LiveProductSnapshot,
): CatalogItem {
  if (snap.source === "stored") return product;
  const soldOut = snap.variants
    .filter((v) => !v.available && v.title !== "Default Title")
    .map((v) => v.title)
    .slice(0, 8);
  return {
    ...product,
    price: snap.price || product.price,
    price_raw: snap.price_raw || product.price_raw,
    available: snap.available !== null ? snap.available : product.available,
    sold_out_options: snap.available && soldOut.length ? soldOut.join(", ") : null,
    fetched_at: snap.checked_at,
    ...(snap.variants.length >= 2
      ? {
          variants: snap.variants.slice(0, 24).map((v) => ({
            id: v.id,
            title: v.title,
            available: v.available,
            price: v.price,
          })),
        }
      : {}),
  };
}
