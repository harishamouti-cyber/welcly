"use client";

import { useState } from "react";
import Link from "next/link";
import { LogoMark } from "./brand";
import { usePathname } from "next/navigation";

const links = [
  ["/#how", "How it works"],
  ["/pricing", "Pricing"],
  ["/grader", "Store grader"],
  ["/example", "Try the sample shop"],
];

export function SiteHeader({
  tone = "paper",
  cta = false,
}: {
  tone?: "paper" | "ink" | "hero";
  /** Show a "Start free" button beside Sign in (homepage). */
  cta?: boolean;
}) {
  const path = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === path;
  const toneClass =
    tone === "ink" ? " is-ink" : tone === "hero" ? " is-hero" : "";
  return (
    <header className={`site-header wrap${toneClass}`}>
      <Link href="/" className="ed-wordmark" aria-label="Welcly home">
        <LogoMark className="ed-mark" />
        Welcly
      </Link>
      <button
        className="menu-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpenPath(open ? null : path)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <nav
        id="site-menu"
        aria-label="Main navigation"
        data-open={open || undefined}
      >
        {links.map(([href, label]) => (
          <Link
            href={href}
            key={href}
            aria-current={path === href ? "page" : undefined}
            onClick={() => setOpenPath(null)}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="header-actions">
        <Link className="header-login" href="/login">
          Sign in
        </Link>
        {cta ? (
          <Link className="header-cta" href="/#start">
            Start free
          </Link>
        ) : null}
      </div>
    </header>
  );
}
