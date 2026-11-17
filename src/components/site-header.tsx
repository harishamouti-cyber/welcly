"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Arrow } from "./brand";

const links = [
  ["/how", "01", "How"],
  ["/pricing", "02", "Pricing"],
  ["/example", "03", "Try Mae"],
];

export function SiteHeader({ tone = "paper" }: { tone?: "paper" | "ink" }) {
  const path = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === path;
  return (
    <header className={`site-header wrap${tone === "ink" ? " is-ink" : ""}`}>
      <Link href="/" className="ed-wordmark" aria-label="Welcly home">
        <span className="ed-mark" aria-hidden="true" />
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
      <nav id="site-menu" aria-label="Main navigation" data-open={open || undefined}>
        {links.map(([href, index, label]) => (
          <Link
            href={href}
            key={href}
            aria-current={path === href ? "page" : undefined}
          >
            <span>{index}</span>
            {label}
          </Link>
        ))}
      </nav>
      <Link className="header-login" href="/login">
        Studio <Arrow diagonal />
      </Link>
    </header>
  );
}
