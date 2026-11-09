import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { notFound } from "next/navigation";
import { demoPages } from "@/lib/demo";
export function generateStaticParams() {
  return [{ path: [] }, { path: ["shipping"] }, { path: ["visit"] }];
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}): Promise<Metadata> {
  const { path = [] } = await params;
  const p = demoPages.find(
    (p) => p.url === `/demo-shop${path.length ? "/" + path.join("/") : ""}`,
  );
  return {
    title: `${p?.title || "Sample shop"} | Demo`,
    description:
      "A fictional homeware shop, with real source pages for the Welcly example clerk.",
    robots: { index: false, follow: false },
  };
}
export default async function DemoShop({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const page = demoPages.find(
    (p) => p.url === `/demo-shop${path.length ? "/" + path.join("/") : ""}`,
  );
  if (!page) notFound();
  return (
    <div className="sample-shop">
      <div className="sample-notice">
        A fictional shop made to try Welcly.{" "}
        <Link href="/example">Back to the example ↗</Link>
      </div>
      <header className="sample-header wrap">
        <Link href="/demo-shop" className="sample-name">
          The Stillroom
        </Link>
        <nav aria-label="Sample shop">
          {demoPages.map((p) => (
            <Link
              key={p.id}
              href={p.url}
              aria-current={p.id === page.id ? "page" : undefined}
            >
              {p.title === "The Stillroom"
                ? "Our shop"
                : p.title === "Visit the shop"
                  ? "Visit"
                  : "Shipping & returns"}
            </Link>
          ))}
        </nav>
      </header>
      <main id="main" className="sample-main wrap">
        <p className="small muted">Everyday, considered.</p>
        <h1>
          {page.title === "The Stillroom"
            ? "Good things.\nFor everyday."
            : page.title}
        </h1>
        <div className="sample-copy">
          {page.text.split(/(?<=[.!?])\s+/).map((sentence, i) => (
            <p key={i}>{sentence}</p>
          ))}
        </div>
      </main>
      <footer className="sample-footer wrap">
        <p>Small things, made with care.</p>
        <Link href="/a/the-stillroom">Ask our shop clerk ↗</Link>
      </footer>
      <Script
        src="/embed.js"
        data-shop="the-stillroom"
        strategy="afterInteractive"
      />
    </div>
  );
}
