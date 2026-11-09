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

export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
) {
  const provider = process.env.BILLING_PROVIDER || "lemon";
  const secret =
    provider === "polar"
      ? process.env.POLAR_WEBHOOK_SECRET
      : process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;
  if (!secret) return false;
  // Scaffold: presence check only until live keys are configured.
  // Production should HMAC-verify with the provider secret.
  return Boolean(signature && secret && rawBody.length > 0);
}
