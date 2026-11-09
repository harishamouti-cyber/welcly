import Link from "next/link";
import { Brand, Arrow } from "./brand";
import type { Shop } from "@/lib/types";
import { SignOut } from "./sign-out";
export function DashboardShell({
  shop,
  active,
  children,
}: {
  shop: Shop;
  active: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="app-header">
        <Brand />
        <div className="app-header-right">
          {shop.owner_id && <SignOut />}
          <span className="small muted">Your counter</span>
          <Link
            className="text-link"
            href={`/a/${shop.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open your clerk
            <Arrow diagonal />
          </Link>
        </div>
      </header>
      <div className="dashboard-layout">
        <aside className="dashboard-sidebar">
          <div className="shop-identity">
            <span className="shop-monogram" aria-hidden="true">
              {shop.name[0]}
            </span>
            <h2>{shop.name}</h2>
            <span className="small muted">
              {new URL(shop.site_url).hostname}
            </span>
          </div>
          <nav aria-label="Your clerk">
            {[
              ["", "Preview"],
              ["/conversations", "Conversations"],
              ["/knowledge", "Knowledge"],
              ["/embed", "Put it on your site"],
              ["/leads", "Visitor emails"],
              ["/team", "Team"],
              ["/billing", "Billing"],
              ["/settings", "Settings"],
            ].map(([suffix, label]) => (
              <Link
                href={`/dashboard/${shop.slug}${suffix}`}
                key={label}
                aria-current={active === suffix ? "page" : undefined}
              >
                {label}
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </nav>
          <Link className="sidebar-new" href="/">
            Create another clerk
            <Arrow />
          </Link>
          <p className="sidebar-note">
            One shop.
            <br />A warmer welcome.
          </p>
        </aside>
        <main id="main" className="dashboard-main">
          {!shop.owner_id && (
            <div className="claim-banner">
              <p>
                This is your draft counter. Keep it by claiming it with your
                email.
              </p>
              <Link
                href={`/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}`}
              >
                Claim my clerk
                <Arrow />
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </>
  );
}
