"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand, Arrow } from "./brand";

const links = [
  ["/how", "How it works"],
  ["/pricing", "Pricing"],
  ["/example", "Try a clerk"],
];

export function SiteHeader() {
  const path = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === path;
  return (
    <header className="site-header wrap">
      <Brand />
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
          >
            {label}
          </Link>
        ))}
      </nav>
      <Link className="header-login" href="/login">
        Your counter <Arrow diagonal />
      </Link>
    </header>
  );
}
