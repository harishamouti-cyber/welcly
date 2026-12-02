import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

/** The 404 answers the way Welcly does: honestly, then points somewhere useful. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="nf">
        <div className="nf-chat" aria-hidden="true">
          <p className="nf-q">Where is this page?</p>
          <p className="nf-a">
            I don’t know. It isn’t on welcly.com, so I won’t guess.
          </p>
        </div>
        <h1>This page doesn’t exist.</h1>
        <p>
          It may have moved, or the link has a typo. These are the pages people
          usually want.
        </p>
        <div className="nf-links">
          <Link className="btn" href="/">
            Home
          </Link>
          <Link className="btn secondary" href="/pricing">
            Pricing
          </Link>
          <Link className="btn secondary" href="/example">
            Try the sample shop
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
