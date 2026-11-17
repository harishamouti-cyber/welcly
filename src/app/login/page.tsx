import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LoginForm } from "@/components/login-form";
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
  return (
    <>
      <SiteHeader />
      <main id="main" className="login-page wrap">
        <div>
          <p className="small muted">For the person behind the shop</p>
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
        </div>
        <div className="login-card">
          {params.error && (
            <p className="error" role="alert">
              That link has expired or could not be verified. Please request a
              fresh one.
            </p>
          )}
          <LoginForm next={next} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
