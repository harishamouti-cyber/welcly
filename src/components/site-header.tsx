"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand, Arrow } from "./brand";

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="site-header wrap">
      <Brand />
      <nav aria-label="Main navigation">
        {[
          ["/how", "How it works"],
          ["/pricing", "Pricing"],
          ["/example", "Try a clerk"],
        ].map(([href, label]) => (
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
