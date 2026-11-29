import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getShop, updateShop } from "@/lib/store";
import { setShopifyToken } from "@/lib/secrets";
import { failure, HttpError, requireOwner } from "@/lib/security";
import { normalizeShopDomain } from "@/lib/shopify-orders";
import {
  registerShopifyWebhooks,
  shopifyOAuthConfigured,
  verifyOAuthState,
  verifyShopifyOAuthHmac,
} from "@/lib/shopify-oauth";
import { publicOrigin } from "@/lib/config";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    if (!shopifyOAuthConfigured()) {
      throw new HttpError(503, "Shopify OAuth is not configured.");
    }
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);

    const url = new URL(req.url);
    const sp = url.searchParams;
    const code = sp.get("code") || "";
    const state = sp.get("state") || "";
    const shopDomain = normalizeShopDomain(sp.get("shop") || "");
    const cookieState = (await cookies()).get(`welcly-shopify-state-${shop.slug}`)?.value;

    if (!code || !state || !shopDomain || state !== cookieState) {
      throw new HttpError(400, "Invalid Shopify authorization state.");
    }
    const verifiedState = verifyOAuthState(state);
    if (!verifiedState || verifiedState.slug !== shop.slug || verifiedState.domain !== shopDomain) {
      throw new HttpError(400, "Shopify authorization expired or mismatched.");
    }
    if (!verifyShopifyOAuthHmac(sp)) {
      throw new HttpError(401, "Shopify signature check failed.");
    }

    const tokenRes = await fetch(`https://${shopDomain}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: process.env.SHOPIFY_CLIENT_ID,
        client_secret: process.env.SHOPIFY_CLIENT_SECRET,
        code,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!tokenRes.ok) {
      throw new HttpError(502, "Could not complete Shopify authorization.");
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new HttpError(502, "Shopify did not return an access token.");
    }

    await setShopifyToken(shop.id, tokenJson.access_token);
    const origin = publicOrigin(req);
    await registerShopifyWebhooks({
      domain: shopDomain,
      token: tokenJson.access_token,
      callbackUrl: `${origin}/api/webhooks/shopify`,
    });
    await updateShop(shop.id, {
      shopify_domain: shopDomain,
      order_lookup_enabled: true,
      setup: {
        ...(shop.setup || {}),
        shopify_webhooks_registered_at: new Date().toISOString(),
      },
    });

    const res = NextResponse.redirect(
      `${origin}/dashboard/${shop.slug}/settings?shopify=connected`,
    );
    res.cookies.delete(`welcly-shopify-state-${shop.slug}`);
    return res;
  } catch (error) {
    return failure(error);
  }
}
