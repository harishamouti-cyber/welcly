import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl } from "./config";
import type { Shop } from "./types";

/**
 * Billing scaffold for the $24/month Welcly Pro plan.
 * Provider is selected with BILLING_PROVIDER=lemon|polar.
 * Checkout URLs and webhook secrets come from env — no live keys required in repo.
 */
export function billingConfigured() {
  const provider = process.env.BILLING_PROVIDER || "lemon";
  if (provider === "polar")
    return Boolean(
      process.env.POLAR_ACCESS_TOKEN && process.env.POLAR_PRODUCT_ID,
    );
  if (provider === "paddle")
    return Boolean(process.env.PADDLE_API_KEY && process.env.PADDLE_PRICE_ID);
  return Boolean(
    process.env.LEMON_SQUEEZY_API_KEY &&
      process.env.LEMON_SQUEEZY_STORE_ID &&
      process.env.LEMON_SQUEEZY_VARIANT_ID,
  );
}

export function planAllowsHideBadge(shop: Shop) {
  return shop.plan === "pro" && shop.plan_status === "active";
}

export async function createCheckoutUrl(shop: Shop, email?: string | null) {
  const provider = process.env.BILLING_PROVIDER || "lemon";
  const success = `${appUrl}/dashboard/${shop.slug}/billing?success=1`;
  const cancel = `${appUrl}/dashboard/${shop.slug}/billing?cancelled=1`;

  if (!billingConfigured()) {
    return {
      url: null as string | null,
      message:
        "Billing is scaffolded. Add Lemon Squeezy or Polar env vars to enable checkout.",
      provider,
    };
  }

  if (provider === "paddle") {
    const token = process.env.PADDLE_API_KEY;
    const price = process.env.PADDLE_PRICE_ID;
    if (!token || !price) {
      return {
        url: null,
        message:
          "Paddle is selected. Add PADDLE_API_KEY and PADDLE_PRICE_ID to enable checkout.",
        provider,
      };
    }
    const response = await fetch(
      "https://api.paddle.com/transactions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: [{ price_id: price, quantity: 1 }],
          custom_data: { shop_id: shop.id, shop_slug: shop.slug },
          checkout: { url: success },
        }),
      },
    );
    if (!response.ok) {
      return {
        url: null,
        message: "Paddle checkout could not be created. Check PADDLE_* env vars.",
        provider,
      };
    }
    const data = (await response.json()) as {
      data?: { checkout?: { url?: string } };
    };
    return {
      url: data.data?.checkout?.url || null,
      message: null,
      provider,
      cancel,
    };
  }

  if (provider === "polar") {
    // Polar checkout session (scaffold — requires live token).
    const response = await fetch("https://api.polar.sh/v1/checkouts/custom/", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.POLAR_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product_id: process.env.POLAR_PRODUCT_ID,
        success_url: success,
        customer_email: email || shop.notify_email || undefined,
        metadata: { shop_id: shop.id, shop_slug: shop.slug },
      }),
    });
    if (!response.ok) {
      return {
        url: null,
        message: "Polar checkout could not be created. Check POLAR_* env vars.",
        provider,
      };
    }
    const data = (await response.json()) as { url?: string };
    return { url: data.url || null, message: null, provider };
  }

  // Lemon Squeezy checkout (scaffold).
  const response = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.LEMON_SQUEEZY_API_KEY}`,
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
    },
    body: JSON.stringify({
      data: {
        type: "checkouts",
        attributes: {
          checkout_data: {
            email: email || shop.notify_email || undefined,
            custom: { shop_id: shop.id, shop_slug: shop.slug },
          },
          product_options: {
            redirect_url: success,
          },
        },
        relationships: {
          store: {
            data: {
              type: "stores",
              id: process.env.LEMON_SQUEEZY_STORE_ID,
            },
          },
          variant: {
            data: {
              type: "variants",
              id: process.env.LEMON_SQUEEZY_VARIANT_ID,
            },
          },
        },
      },
    }),
  });
  if (!response.ok) {
    return {
      url: null,
      message:
        "Lemon Squeezy checkout could not be created. Check LEMON_SQUEEZY_* env vars.",
      provider,
      cancel,
    };
  }
  const data = (await response.json()) as {
    data?: { attributes?: { url?: string } };
  };
  return {
    url: data.data?.attributes?.url || null,
    message: null,
    provider,
    cancel,
  };
}

function hmacEqual(expected: string, received: string) {
  const left = Buffer.from(expected);
  const right = Buffer.from(received);
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}

/** Lemon Squeezy: hex HMAC-SHA256 of the raw body in `X-Signature`. */
export function verifyLemonSignature(rawBody: string, signature: string | null) {
  const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
  return hmacEqual(digest, signature.trim());
}

/** Polar Standard Webhooks: v1 signature over `id.timestamp.body`. */
export function verifyPolarSignature(rawBody: string, headers: Headers) {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signature =
    headers.get("webhook-signature") || headers.get("x-polar-signature");
  if (!secret || !id || !timestamp || !signature) return false;
  const key = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice("whsec_".length), "base64")
    : Buffer.from(secret);
  const digest = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest("base64");
  return signature.split(" ").some((part) => {
    const value = part.startsWith("v1,") ? part.slice(3) : part;
    return hmacEqual(digest, value);
  });
}

/** Paddle: `Paddle-Signature` is `ts=...;h1=hex` over `ts:body`. */
export function verifyPaddleSignature(rawBody: string, header: string | null) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = Object.fromEntries(
    header.split(";").map((piece) => {
      const [key, ...rest] = piece.split("=");
      return [key, rest.join("=")];
    }),
  );
  if (!parts.ts || !parts.h1) return false;
  const digest = createHmac("sha256", secret)
    .update(`${parts.ts}:${rawBody}`)
    .digest("hex");
  return hmacEqual(digest, parts.h1);
}

export function verifyWebhookSignature(rawBody: string, headers: Headers) {
  const provider = process.env.BILLING_PROVIDER || "lemon";
  if (provider === "polar") return verifyPolarSignature(rawBody, headers);
  if (provider === "paddle")
    return verifyPaddleSignature(rawBody, headers.get("paddle-signature"));
  return verifyLemonSignature(rawBody, headers.get("x-signature"));
}
