import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authClient, adminDb } from "@/lib/supabase";
import { getShop } from "@/lib/store";
import { validClaim, hash } from "@/lib/security";
import { appUrl } from "@/lib/config";
export async function GET(req: Request) {
  const url = new URL(req.url),
    code = url.searchParams.get("code"),
    raw = url.searchParams.get("next") || "/dashboard";
  const next = /^\/dashboard(?:\/[a-z0-9-]+)?$/.test(raw) ? raw : "/dashboard";
  const client = await authClient();
  if (code && client) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const user = data.user;
      const profile = await adminDb()
        .from("profiles")
        .upsert({ id: user.id, email: user.email });
      if (profile.error)
        return NextResponse.redirect(`${appUrl}/login?error=service`);
      const slug = next.split("/")[2];
      if (slug) {
        const shop = await getShop(slug),
          jar = await cookies();
        const token = shop
          ? jar.get(`welcly-draft-${shop.id}`)?.value
          : undefined;
        if (
          shop &&
          !shop.owner_id &&
          Date.now() - Date.parse(shop.created_at) < 7 * 86400000 &&
          validClaim(token, shop.claim_hash)
        ) {
          const result = await adminDb()
            .from("shops")
            .update({
              owner_id: user.id,
              notify_email: user.email,
              claim_hash: null,
            })
            .eq("id", shop.id)
            .is("owner_id", null)
            .eq("claim_hash", hash(token!));
          if (result.error)
            return NextResponse.redirect(`${appUrl}/login?error=service`);
          jar.delete(`welcly-draft-${shop.id}`);
        }
      }
      return NextResponse.redirect(`${appUrl}${next}`);
    }
  }
  return NextResponse.redirect(`${appUrl}/login?error=expired`);
}
