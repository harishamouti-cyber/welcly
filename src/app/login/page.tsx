import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LoginForm } from "@/components/login-form";
import { getShop } from "@/lib/store";
import { Key } from "@phosphor-icons/react/dist/ssr";
export const metadata: Metadata = {
  title: "Come back to your chatbot",
  description: "Sign in to your Welcly chatbot with one email link.",
  robots: { index: false, follow: false },
};
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next =
    params.next && /^\/dashboard(?:\/[a-z0-9-]+)?$/.test(params.next)
      ? params.next
      : "/dashboard";
  // Coming from a draft chatbot's "Claim" button: say which chatbot this email will keep.
  const slug = next.match(/^\/dashboard\/([a-z0-9-]+)$/)?.[1];
  const shop = slug ? await getShop(slug).catch(() => null) : null;
  const claiming = shop && !shop.owner_id ? shop : null;
  const host = claiming ? new URL(claiming.site_url).hostname.replace(/^www\./, "") : "";
  const bot = claiming?.bot_name || "Mae";
  return (
    <>
      <SiteHeader />
      <main id="main" className={`login-page${claiming ? " is-claim" : ""}`}>
        <div>
          {claiming ? (
            <>
              <h1>
                Keep {bot}
                <br />
                for {claiming.name}.
              </h1>
              <p>
                Enter your email and we’ll send one link. Open it and this chatbot, its answers and
                its settings are yours.
              </p>
              <div className="claim-shop" aria-label="The chatbot you are claiming">
                <span className="claim-shop-mark" aria-hidden="true">
                  {claiming.name[0]}
                </span>
                <span className="claim-shop-text">
                  <strong>{claiming.name}</strong>
                  <span>{host}</span>
                </span>
                <span className="claim-shop-tag">
                  <Key size={14} weight="bold" aria-hidden="true" />
                  Draft
                </span>
              </div>
            </>
          ) : (
            <>
              <h1>
                Welcome back
                <br />
                to your chatbot.
              </h1>
              <p>
                Sign in, or claim the chatbot you just made.
                <br />
                We’ll send a link straight to your inbox.
              </p>
            </>
          )}
        </div>
        <div className="login-card">
          {params.error && (
            <p className="error" role="alert">
              That link has expired or could not be verified. Please request a
              fresh one.
            </p>
          )}
          <LoginForm next={next} claimName={claiming ? bot : undefined} />
        </div>
      </main>
      <SiteFooter compact />
    </>
  );
}
