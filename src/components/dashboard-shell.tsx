import Link from "next/link";
import { Arrow, LogoMark } from "./brand";
import type { Shop } from "@/lib/types";
import { SignOut } from "./sign-out";
import { DeleteAccount } from "./delete-account";
import { StudioTheme } from "./studio-theme";
import { ChatPanel } from "./chat-panel";
import { CommandMenu } from "./command-menu";
import { publicShop } from "@/lib/types";
import "./studio.css";
export function DashboardShell({
  shop,
  active,
  badges,
  children,
}: {
  shop: Shop;
  active: string;
  badges?: { unanswered?: number; leads?: number };
  children: React.ReactNode;
}) {
  return (
    <div className="studio-app studio-v8">
      <header className="app-header">
        <Link href="/" className="ed-wordmark" aria-label="Welcly home">
          <LogoMark className="ed-mark" />
          Welcly
        </Link>
        <div className="app-header-right">
          <CommandMenu slug={shop.slug} botName={shop.bot_name || "Mae"} />
          <StudioTheme />
          {shop.owner_id && (
            <>
              <DeleteAccount />
              <SignOut />
            </>
          )}
          <span className="small muted">{shop.bot_name || "Mae"}</span>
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
      <div className={`dashboard-layout${["/settings", "/embed"].includes(active) ? "" : " has-rail"}`}>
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
                  "Build",
                  [
                    ["", "Home"],
                    ["/knowledge", "Knowledge"],
                    ["/tests", "Answer tests"],
                    ["/booking", "Bookings"],
                    ["/settings", "Settings"],
                  ],
                ],
                [
                  "Listen",
                  [
                    ["/conversations", "Conversations"],
                    ["/leads", "Leads"],
                  ],
                ],
                [
                  "Ship",
                  [
                    ["/embed", "Put it on your site"],
                    ["/ai", "Found by AI"],
                    ["/team", "Team"],
                    ["/security", "Security"],
                    ["/billing", "Billing"],
                  ],
                ],
              ] as const
            ).map(([group, items]) => (
              <div key={group}>
                <p className="studio-group">{group}</p>
                {items.map(([suffix, label]) => {
                  const count =
                    suffix === "/conversations"
                      ? badges?.unanswered
                      : suffix === "/leads"
                        ? badges?.leads
                        : undefined;
                  return (
                    <Link
                      href={`/dashboard/${shop.slug}${suffix}`}
                      key={label}
                      aria-current={active === suffix ? "page" : undefined}
                    >
                      <span>{label}</span>
                      {count ? <span className="nav-badge">{count}</span> : null}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <Link className="sidebar-new" href="/">
            Create another chatbot
            <Arrow />
          </Link>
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
        {!["/settings", "/embed"].includes(active) && (
          <aside className="studio-rail" aria-label={`Try ${shop.bot_name || "Mae"}`}>
            <p className="studio-rail-label small muted">
              Live preview. This is what visitors see.
            </p>
            <ChatPanel shop={publicShop(shop)} prompts={shop.starter_questions || []} />
          </aside>
        )}
      </div>
    </div>
  );
}
