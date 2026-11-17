import Link from "next/link";
import { Arrow } from "./brand";
import type { Shop } from "@/lib/types";
import { SignOut } from "./sign-out";
import { DeleteAccount } from "./delete-account";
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
    <div className="studio-app">
      <header className="app-header">
        <Link href="/" className="ed-wordmark" aria-label="Welcly home">
          <span className="ed-mark" aria-hidden="true" />
          Welcly
        </Link>
        <div className="app-header-right">
          {shop.owner_id && (
            <>
              <DeleteAccount />
              <SignOut />
            </>
          )}
          <span className="small muted">Your chatbot</span>
          <Link
            className="text-link"
            href={`/a/${shop.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Mae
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
            <span className="studio-mark">Studio</span>
          </div>
          <nav aria-label="Studio">
            {(
              [
                [
                  "I Build",
                  [
                    ["", "Preview"],
                    ["/knowledge", "Knowledge"],
                    ["/booking", "Bookings"],
                    ["/settings", "Settings"],
                  ],
                ],
                [
                  "II Listen",
                  [
                    ["/conversations", "Conversations"],
                    ["/leads", "Leads"],
                  ],
                ],
                [
                  "III Ship",
                  [
                    ["/embed", "Put it on your site"],
                    ["/team", "Team"],
                    ["/billing", "Billing"],
                  ],
                ],
              ] as const
            ).map(([group, items]) => (
              <div key={group}>
                <p className="studio-group">{group}</p>
                {items.map(([suffix, label]) => (
                  <Link
                    href={`/dashboard/${shop.slug}${suffix}`}
                    key={label}
                    aria-current={active === suffix ? "page" : undefined}
                  >
                    {label}
                    <span aria-hidden="true">↗</span>
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <Link className="sidebar-new" href="/">
            Create another chatbot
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
                This is your draft chatbot. Keep it by claiming it with your
                email.
              </p>
              <Link
                href={`/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}`}
              >
                Claim Mae
                <Arrow />
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
