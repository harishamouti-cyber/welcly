import Link from "next/link";
import { Arrow, LogoMark } from "./brand";
import type { Shop } from "@/lib/types";
import { draftDaysLeft } from "@/lib/drafts";
import { SignOut } from "./sign-out";
import { DeleteAccount } from "./delete-account";
import { StudioTheme } from "./studio-theme";
import { ChatPanel } from "./chat-panel";
import { CommandMenu } from "./command-menu";
import { publicShop } from "@/lib/types";
import "./studio.css";
import "./studio-v9.css";
import "./studio-v10.css";
import {
  AddressBook,
  ArrowUpRight,
  BookOpenText,
  CalendarBlank,
  CaretUpDown,
  ChatsCircle,
  Code,
  CreditCard,
  DotsThreeCircle,
  Globe,
  House,
  Key,
  ListChecks,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";

type NavItem = readonly [suffix: string, label: string, icon: Icon];
const NAV: ReadonlyArray<readonly [group: string, items: ReadonlyArray<NavItem>]> = [
  [
    "Build",
    [
      ["", "Home", House],
      ["/knowledge", "Knowledge", BookOpenText],
      ["/booking", "Bookings", CalendarBlank],
      ["/settings", "Settings", SlidersHorizontal],
    ],
  ],
  [
    "Listen",
    [
      ["/conversations", "Conversations", ChatsCircle],
      ["/leads", "Leads", AddressBook],
    ],
  ],
  [
    "Ship",
    [
      ["/embed", "Put it on your site", Code],
    ],
  ],
];
/**
 * Pages owners open rarely: reached from Settings (and ⌘K), so the menu stays short. While one
 * is open, Settings shows as the current item.
 */
export const MORE_SETTINGS: ReadonlyArray<readonly [suffix: string, label: string, hint: string, icon: Icon]> = [
  ["/tests", "Answer tests", "Questions checked after every website read", ListChecks],
  ["/ai", "Found by AI", "How ChatGPT and others see your shop", Globe],
  ["/team", "Team", "Invite someone to help", UsersThree],
  ["/security", "Security and activity", "Sign-in and who changed what", ShieldCheck],
  ["/billing", "Plan and billing", "Your plan and invoices", CreditCard],
];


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
  const bot = shop.bot_name || "Mae";
  const showBookings =
    Boolean(shop.booking_link) || !(shop.catalog || []).some((c) => c.kind === "product");
  const moreActive = !["", "/conversations", "/leads", "/knowledge"].includes(active);
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const liveHost = shop.setup?.widget_seen_at ? shop.setup.widget_seen_host || host : null;
  // One honest word for where this chatbot stands, shown on every Studio page.
  const status = shop.paused
    ? { label: "Paused", tone: "is-paused" }
    : !shop.owner_id
      ? { label: "Draft", tone: "is-draft" }
      : liveHost
        ? { label: `Live on ${liveHost}`, tone: "is-live" }
        : { label: "Not on your site yet", tone: "is-ready" };
  return (
    <div className="studio-app studio-v8 studio-v9">
      <header className="app-header">
        <Link href="/" className="ed-wordmark" aria-label="Welcly home">
          <LogoMark className="ed-mark" />
          Welcly
        </Link>
        <div className="app-header-right">
          <span className={`studio-state ${status.tone}`}>
            <span className="studio-state-dot" aria-hidden="true" />
            {status.label}
          </span>
          <CommandMenu slug={shop.slug} botName={bot} />
          <StudioTheme />
          <Link
            className="studio-open"
            href={`/a/${shop.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open {bot}
            <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
          </Link>
        </div>
      </header>
      <div className={`dashboard-layout${["/settings", "/embed"].includes(active) ? "" : " has-rail"}`}>
        <aside className="dashboard-sidebar">
          <Link className="shop-switch" href="/dashboard" title="All your chatbots">
            <span className="shop-monogram" aria-hidden="true">
              {shop.name[0]}
            </span>
            <span className="shop-switch-text">
              <span className="shop-switch-name">{shop.name}</span>
              <span className="shop-switch-host">{host}</span>
            </span>
            <span className="sr-only">All your chatbots</span>
            <CaretUpDown className="shop-switch-caret" size={16} aria-hidden="true" />
          </Link>
          <nav aria-label="Studio">
            {NAV.map(([group, items]) => (
              <div key={group}>
                <p className="studio-group">{group}</p>
                {items
                  // Bookings only for businesses that take them: a shop that sells products and
                  // set no booking link doesn't need the page in its menu.
                  .filter(([suffix]) => suffix !== "/booking" || showBookings || active === "/booking")
                  .map(([suffix, label, Glyph]) => {
                  const count =
                    suffix === "/conversations"
                      ? badges?.unanswered
                      : suffix === "/leads"
                        ? badges?.leads
                        : undefined;
                  const current =
                    active === suffix || (suffix === "/settings" && MORE_SETTINGS.some(([s]) => s === active));
                  return (
                    <Link
                      href={`/dashboard/${shop.slug}${suffix}`}
                      key={label}
                      aria-current={current ? "page" : undefined}
                    >
                      <Glyph
                        className="nav-icon"
                        size={18}
                        weight={current ? "fill" : "regular"}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                      {count ? <span className="nav-badge">{count}</span> : null}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sidebar-foot">
            <Link className="sidebar-new" href="/">
              <Plus size={16} weight="bold" aria-hidden="true" />
              Create another chatbot
            </Link>
            {shop.owner_id ? (
              <div className="sidebar-account">
                <SignOut />
                <DeleteAccount />
              </div>
            ) : null}
          </div>
        </aside>
        <main id="main" className="dashboard-main">
          {!shop.owner_id && active !== "" ? (
            // Home carries the full reminder; every other page gets one quiet line.
            <p className="claim-slim small">
              <Key size={16} weight="duotone" aria-hidden="true" />
              <span>
                Draft: claim {bot} within {Math.max(1, draftDaysLeft(shop))}{" "}
                {draftDaysLeft(shop) <= 1 ? "day" : "days"} to keep it.
              </span>
              <Link href={`/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}`}>Claim {bot}</Link>
            </p>
          ) : null}
          {!shop.owner_id && active === "" && (
            <div className="claim-banner">
              <span className="claim-icon" aria-hidden="true">
                <Key size={20} weight="duotone" />
              </span>
              <div className="claim-text">
                <p className="claim-title">This chatbot is a draft.</p>
                <p className="claim-sub">
                  {draftDaysLeft(shop) <= 1
                    ? `Claim it today with your email, or this browser can no longer open ${bot}.`
                    : `Claim it with your email in the next ${draftDaysLeft(shop)} days so ${bot} stays yours. One link, no password.`}
                </p>
              </div>
              <Link
                className="btn claim-cta"
                href={`/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}`}
              >
                Claim {bot}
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
            <ChatPanel shop={publicShop(shop)} prompts={shop.starter_questions || []} ownerSlug={shop.slug} />
          </aside>
        )}
      </div>
      {/* Phones: the four places owners go every day, always one thumb away. */}
      <nav className="studio-tabbar" aria-label="Quick menu">
        {(
          [
            ["", "Home", House, 0],
            ["/conversations", "Inbox", ChatsCircle, badges?.unanswered || 0],
            ["/leads", "Leads", AddressBook, badges?.leads || 0],
            ["/knowledge", "Knowledge", BookOpenText, 0],
          ] as const
        ).map(([suffix, label, Glyph, count]) => (
          <Link
            key={label}
            href={`/dashboard/${shop.slug}${suffix}`}
            aria-current={active === suffix ? "page" : undefined}
          >
            <span className="studio-tab-icon">
              <Glyph size={22} weight={active === suffix ? "fill" : "regular"} aria-hidden="true" />
              {count ? <span className="studio-tab-badge">{count > 99 ? "99+" : count}</span> : null}
            </span>
            {label}
          </Link>
        ))}
        {/* Everything else, so phones need only this one menu. */}
        <details className="studio-tab-more">
          <summary aria-current={moreActive ? "page" : undefined}>
            <span className="studio-tab-icon">
              <DotsThreeCircle size={22} weight={moreActive ? "fill" : "regular"} aria-hidden="true" />
            </span>
            More
          </summary>
          <div className="studio-tab-sheet">
            {[
              ...NAV.flatMap(([, items]) => items).filter(
                ([suffix]) =>
                  !["", "/conversations", "/leads", "/knowledge"].includes(suffix) &&
                  (suffix !== "/booking" || showBookings || active === "/booking"),
              ),
              ...MORE_SETTINGS.map(([suffix, label, , Glyph]) => [suffix, label, Glyph] as const),
            ].map(([suffix, label, Glyph]) => (
              <Link
                key={suffix}
                href={`/dashboard/${shop.slug}${suffix}`}
                aria-current={active === suffix ? "page" : undefined}
              >
                <Glyph size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <Link href="/dashboard">
              <CaretUpDown size={18} aria-hidden="true" />
              All your chatbots
            </Link>
          </div>
        </details>
      </nav>
    </div>
  );
}
