import { NextResponse } from "next/server";
import { getShop } from "@/lib/store";
import { failure, HttpError, requireOwner } from "@/lib/security";
import { normalizeShopDomain } from "@/lib/shopify-orders";
import {
  buildShopifyAuthorizeUrl,
  createOAuthState,
  shopifyOAuthConfigured,
} from "@/lib/shopify-oauth";
import { publicOrigin } from "@/lib/config";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    if (!shopifyOAuthConfigured()) {
      throw new HttpError(
        503,
        "Shopify OAuth is not configured on this server yet. Use an Admin API token instead.",
      );
    }
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const domainInput =
      new URL(req.url).searchParams.get("domain") ||
      shop.shopify_domain ||
      shop.site_url;
    const domain = normalizeShopDomain(domainInput);
    if (!domain) {
      throw new HttpError(400, "Enter a valid *.myshopify.com domain.");
    }
    const state = createOAuthState(shop.slug, domain);
    const origin = publicOrigin(req);
    const redirectUri = `${origin}/api/shops/${shop.slug}/shopify/callback`;
    const authUrl = buildShopifyAuthorizeUrl({ domain, state, redirectUri });
    const res = NextResponse.redirect(authUrl);
    res.cookies.set(`welcly-shopify-state-${shop.slug}`, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      maxAge: 900,
      path: "/",
    });
    return res;
  } catch (error) {
    return failure(error);
  }
}
