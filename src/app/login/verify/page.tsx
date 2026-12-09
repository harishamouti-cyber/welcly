import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SecondStepForm } from "@/components/second-step-form";

export const metadata: Metadata = {
  title: "Enter your code",
  robots: { index: false, follow: false },
};

export default async function VerifyLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  // Only ever back into Studio.
  const next =
    params.next && /^\/dashboard(?:\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(params.next) ? params.next : "/dashboard";
  return (
    <>
      <SiteHeader />
      <main id="main" className="login-page">
        <div>
          <h1>One more step.</h1>
          <p>Two-step login is on for this account. Open your authenticator app and enter the 6-digit code for Welcly.</p>
        </div>
        <div className="login-card">
          <SecondStepForm next={next} supportEmail={process.env.SUPPORT_EMAIL || null} />
        </div>
      </main>
      <SiteFooter compact />
    </>
  );
}
