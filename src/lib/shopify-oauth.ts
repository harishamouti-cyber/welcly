import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { CatalogItem } from "./types";
import { normalizeShopDomain, SHOPIFY_API_VERSION } from "./shopify-orders";
import { formatPrice, resolveProductImage } from "./catalog";

export const SHOPIFY_OAUTH_SCOPES = "read_orders,read_products";

export function shopifyOAuthConfigured() {
  return Boolean(
    process.env.SHOPIFY_CLIENT_ID?.trim() &&
      process.env.SHOPIFY_CLIENT_SECRET?.trim(),
  );
}

function oauthSigningKey() {
  return (
    process.env.SHOPIFY_CLIENT_SECRET?.trim() ||
    process.env.WELCLY_SECRET_KEY?.trim() ||
    "welcly-dev-oauth"
  );
}

export function createOAuthState(slug: string, domain: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      slug,
      domain,
      nonce: randomBytes(12).toString("hex"),
      ts: Date.now(),
    }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", oauthSigningKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOAuthState(
  state: string,
  maxAgeMs = 15 * 60 * 1000,
): { slug: string; domain: string } | null {
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", oauthSigningKey())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { slug?: string; domain?: string; ts?: number };
    if (!parsed.slug || !parsed.domain || !parsed.ts) return null;
    if (Date.now() - parsed.ts > maxAgeMs) return null;
    return { slug: parsed.slug, domain: parsed.domain };
  } catch {
    return null;
  }
}

export function buildShopifyAuthorizeUrl(input: {
  domain: string;
  state: string;
  redirectUri: string;
  clientId?: string;
}) {
  const host = normalizeShopDomain(input.domain);
  if (!host) throw new Error("Invalid myshopify.com domain.");
  const clientId = input.clientId || process.env.SHOPIFY_CLIENT_ID?.trim() || "";
  const url = new URL(`https://${host}/admin/oauth/authorize`);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("scope", SHOPIFY_OAUTH_SCOPES);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("state", input.state);
  return url.toString();
}

/** Verifies Shopify OAuth callback HMAC-SHA256 query parameter in constant time. */
export function verifyShopifyOAuthHmac(
  params: URLSearchParams,
  secret = process.env.SHOPIFY_CLIENT_SECRET?.trim() || "",
): boolean {
  const hmac = params.get("hmac");
  if (!hmac || !secret) return false;
  const pairs: string[] = [];
  for (const [k, v] of params.entries()) {
    if (k === "hmac" || k === "signature") continue;
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const digest = createHmac("sha256", secret)
    .update(pairs.join("&"))
    .digest("hex");
  const a = Buffer.from(hmac, "utf8");
  const b = Buffer.from(digest, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Verifies X-Shopify-Hmac-Sha256 webhook signature (base64) in constant time. */
export function verifyShopifyWebhookHmac(
  rawBody: string,
  hmacHeader: string | null,
  secret =
    process.env.SHOPIFY_WEBHOOK_SECRET?.trim() ||
    process.env.SHOPIFY_CLIENT_SECRET?.trim() ||
    "",
): boolean {
  if (!hmacHeader || !secret) return false;
  const digest = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(hmacHeader.trim(), "utf8");
  const b = Buffer.from(digest, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function registerShopifyWebhooks(input: {
  domain: string;
  token: string;
  callbackUrl: string;
  fetchImpl?: typeof fetch;
}) {
  const fetcher = input.fetchImpl || fetch;
  const topics = [
    "PRODUCTS_CREATE",
    "PRODUCTS_UPDATE",
    "PRODUCTS_DELETE",
    "ORDERS_CREATE",
    "APP_UNINSTALLED",
  ];
  const mutation = `mutation ($topic: WebhookSubscriptionTopic!, $url: URL!) {
    webhookSubscriptionCreate(topic: $topic, webhookSubscription: { callbackUrl: $url, format: JSON }) {
      webhookSubscription { id }
      userErrors { message }
    }
  }`;
  for (const topic of topics) {
    try {
      await fetcher(
        `https://${input.domain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": input.token,
          },
          body: JSON.stringify({
            query: mutation,
            variables: { topic, url: input.callbackUrl },
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
    } catch {
      /* best-effort registration */
    }
  }
}

type ShopifyWebhookProduct = {
  id?: number | string;
  title?: string;
  handle?: string;
  body_html?: string;
  image?: { src?: string | null } | null;
  images?: Array<{ src?: string | null }>;
  variants?: Array<{
    id?: number | string;
    title?: string;
    price?: string;
    inventory_quantity?: number;
    inventory_management?: string | null;
    inventory_policy?: string | null;
  }>;
};

function inferCurrencySymbol(catalog: CatalogItem[]): string | null {
  for (const item of catalog) {
    const sym = (item.price || "").match(/^(?:CA\$|A\$|NZ\$|HK\$|S\$|US\$|[$£€¥₹])/)?.[0];
    if (sym) return sym;
  }
  return null;
}

/** Applies a real-time Shopify product webhook to the shop's stored catalog. */
export function applyShopifyProductWebhook(
  existing: CatalogItem[],
  topic: string,
  payload: ShopifyWebhookProduct,
  siteUrl: string,
): CatalogItem[] {
  const idStr = payload.id ? String(payload.id) : "";
  if (!idStr) return existing;
  const cleanTopic = topic.toLowerCase();
  if (cleanTopic === "products/delete") {
    return existing.filter(
      (c) =>
        !(
          c.kind === "product" &&
          (c.id === idStr || c.id === `shopify-${idStr}`)
        ),
    );
  }
  if (cleanTopic !== "products/create" && cleanTopic !== "products/update") {
    return existing;
  }
  const title = (payload.title || "").trim();
  if (!title) return existing;
  const origin = new URL(siteUrl).origin;
  const url = payload.handle ? `${origin}/products/${payload.handle}` : siteUrl;
  const variants = payload.variants || [];
  const prices = variants
    .map((v) => Number(v.price))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const currency = inferCurrencySymbol(existing);
  const priceStr =
    minPrice !== null
      ? currency && /^(?:CA\$|A\$|NZ\$|HK\$|S\$|US\$|[$£€¥₹])$/.test(currency)
        ? `${currency}${minPrice.toFixed(2)}`
        : formatPrice(minPrice.toFixed(2), currency)
      : null;
  const isAvailable = (v: NonNullable<ShopifyWebhookProduct["variants"]>[number]) => {
    if (!v.inventory_management || v.inventory_policy === "continue") return true;
    return typeof v.inventory_quantity === "number" ? v.inventory_quantity > 0 : true;
  };
  const availableVariants = variants.filter(isAvailable);
  const soldOutNames = variants
    .filter((v) => !isAvailable(v) && v.title && v.title !== "Default Title")
    .map((v) => v.title!)
    .slice(0, 6);
  const optionNames = variants
    .map((v) => v.title)
    .filter((t): t is string => Boolean(t && t !== "Default Title"))
    .slice(0, 8);
  const firstAvailable = availableVariants[0] || variants[0];
  const plainDesc = (payload.body_html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 280);
  const prev = existing.find(
    (c) =>
      c.kind === "product" &&
      (c.id === `shopify-${idStr}` ||
        c.id === idStr ||
        c.url.replace(/\/+$/, "").toLowerCase() === url.replace(/\/+$/, "").toLowerCase()),
  );
  const webhookImage =
    resolveProductImage(payload.image?.src, origin) ||
    resolveProductImage(payload.images?.[0]?.src, origin) ||
    prev?.image ||
    null;
  const item: CatalogItem = {
    id: `shopify-${idStr}`,
    kind: "product",
    title,
    url,
    image: webhookImage,
    price: priceStr,
    price_raw: minPrice !== null ? String(minPrice) : null,
    variant: optionNames.length ? optionNames.join(", ") : null,
    description: plainDesc || null,
    fetched_at: new Date().toISOString(),
    available: variants.length ? availableVariants.length > 0 : null,
    sold_out_options: soldOutNames.length ? soldOutNames.join(", ") : null,
    variant_id: firstAvailable?.id ? String(firstAvailable.id) : null,
  };
  const next = existing.filter(
    (c) =>
      !(
        c.kind === "product" &&
        (c.id === item.id || c.id === idStr || c.url.toLowerCase() === url.toLowerCase())
      ),
  );
  return [item, ...next].slice(0, 1000);
}
