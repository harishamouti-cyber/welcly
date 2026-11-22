import { cookies } from "next/headers";
import { getShop } from "@/lib/store";
import { validClaim } from "@/lib/security";
import { appUrl } from "@/lib/config";

export const runtime = "nodejs";

const DRAFT_DAYS = 7;

/**
 * Demo link for a draft chatbot: /claim/<slug>/<token>. Whoever opens it can keep the draft,
 * so it is shared like an invite. It hands the draft cookie to that browser and opens the demo.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await ctx.params;
  const shop = await getShop(slug);
  if (!shop) return Response.redirect(`${appUrl}/`, 302);
  const fresh = Date.now() - Date.parse(shop.created_at) < DRAFT_DAYS * 86400000;
  if (shop.owner_id || !fresh || !validClaim(token, shop.claim_hash))
    return Response.redirect(`${appUrl}/a/${shop.slug}`, 302);
  (await cookies()).set(`welcly-draft-${shop.id}`, token, {
    httpOnly: true,
    secure: appUrl.startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Math.floor((Date.parse(shop.created_at) + DRAFT_DAYS * 86400000 - Date.now()) / 1000)),
  });
  return Response.redirect(`${appUrl}/demo/${shop.slug}`, 302);
}
