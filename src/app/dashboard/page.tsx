import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/supabase";
import { listShops } from "@/lib/store";
import { SiteHeader } from "@/components/site-header";
import { CreateClerk } from "@/components/create-clerk";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your shops",
  robots: { index: false, follow: false },
};
export default async function Dashboard() {
  const auth = await authClient(),
    user = auth ? (await auth.auth.getUser()).data.user : null;
  if (auth && !user) redirect("/login");
  const shops = user ? await listShops(user.id) : [];
  return (
    <>
      <SiteHeader />
      <main id="main" className="simple-main wrap">
        <h1>Your counter.</h1>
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
            Your claimed shops will live here. Start by creating a clerk.
          </p>
        )}
        <div className="dashboard-create">
          <CreateClerk />
        </div>
      </main>
    </>
  );
}
