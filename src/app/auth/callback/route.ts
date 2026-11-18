import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authClient, adminDb } from "@/lib/supabase";
import { getShop, listChatbots } from "@/lib/store";
import { canCreateChatbot } from "@/lib/plans";
import { validClaim, hash } from "@/lib/security";

function safeNext(raw: string | null) {
  const value = raw || "/dashboard";
  return /^\/dashboard(?:\/[a-z0-9-]+)?$/.test(value) ? value : "/dashboard";
}

/** Stay on the host that received the callback — never bounce to localhost. */
function redirectOn(req: Request, path: string) {
  return NextResponse.redirect(new URL(path, req.url));
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const client = await authClient();

  const tokenHash = url.searchParams.get("token_hash");
  const otpType = url.searchParams.get("type");

  let user: { id: string; email?: string | null } | null = null;
  if (code && client) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error && data.user) user = data.user;
  } else if (tokenHash && client) {
    const { data, error } = await client.auth.verifyOtp({
      type: otpType === "magiclink" || otpType === "email" ? otpType : "email",
      token_hash: tokenHash,
    });
    if (!error && data.user) user = data.user;
  }

  if (user && client) {
    const profile = await adminDb()
      .from("profiles")
      .upsert({ id: user.id, email: user.email });
    if (profile.error) return redirectOn(req, "/login?error=service");

    const slug = next.split("/")[2];
    if (slug) {
      const shop = await getShop(slug);
      const jar = await cookies();
      const token = shop ? jar.get(`welcly-draft-${shop.id}`)?.value : undefined;
      if (
        shop &&
        !shop.owner_id &&
        Date.now() - Date.parse(shop.created_at) < 7 * 86400000 &&
        validClaim(token, shop.claim_hash)
      ) {
        // Claiming a draft counts as creating a chatbot on this account.
        const owned = await listChatbots(user.id);
        const allowance = canCreateChatbot(owned);
        if (!allowance.ok)
          return redirectOn(req, "/dashboard?error=chatbot-limit");
        const result = await adminDb()
          .from("shops")
          .update({
            owner_id: user.id,
            notify_email: user.email,
            claim_hash: null,
            plan: allowance.plan,
            plan_status: allowance.plan === "pro" ? "active" : "inactive",
          })
          .eq("id", shop.id)
          .is("owner_id", null)
          .eq("claim_hash", hash(token!));
        if (result.error) return redirectOn(req, "/login?error=service");
        jar.delete(`welcly-draft-${shop.id}`);
      }
    }
    return redirectOn(req, next);
  }
  return redirectOn(req, "/login?error=expired");
}
