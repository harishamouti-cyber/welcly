import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Mark, Arrow } from "@/components/brand";
export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="not-found wrap">
        <Mark />
        <p className="small muted">404: an empty shelf</p>
        <h1>
          Nothing behind
          <br />
          this counter.
        </h1>
        <p>
          The page may have moved, or Mae isn’t behind this counter anymore.
        </p>
        <p className="not-found-hint small muted">
          Type <kbd>M</kbd>
          <kbd>A</kbd>
          <kbd>E</kbd> on the homepage if you need a quiet wink.
        </p>
        <Link className="btn" href="/">
          Back to Welcly
          <Arrow />
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
