import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/supabase";
import { listShops } from "@/lib/store";
import { SiteHeader } from "@/components/site-header";
import { CreateMae } from "@/components/create-mae";
import { canCreateChatbot, chatbotLimitMessage, PLAN_LIMITS } from "@/lib/plans";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your chatbots",
  robots: { index: false, follow: false },
};
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const auth = await authClient(),
    user = auth ? (await auth.auth.getUser()).data.user : null;
  if (auth && !user) redirect("/login");
  const shops = user ? await listShops(user.id) : [];
  const allowance = canCreateChatbot(shops);
  return (
    <>
      <SiteHeader />
      <main id="main" className="simple-main wrap">
        <h1>Your chatbots.</h1>
        {user ? (
          <p className="muted">
            {PLAN_LIMITS[allowance.plan].label} plan: {allowance.used} of{" "}
            {allowance.limit} chatbot{allowance.limit === 1 ? "" : "s"} used.
            {!allowance.ok || error === "chatbot-limit"
              ? ` ${chatbotLimitMessage(allowance.plan)}`
              : ""}
          </p>
        ) : null}
        {shops.length ? (
          <div className="shop-list">
            {shops.map((shop) => (
              <Link key={shop.id} href={`/dashboard/${shop.slug}`}>
                <h2>{shop.name}</h2>
                <span>{new URL(shop.site_url).hostname} ↗</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">
            Your claimed chatbots will live here. Start by creating one.
          </p>
        )}
        <div className="dashboard-create">
          <CreateMae />
        </div>
      </main>
    </>
  );
}
