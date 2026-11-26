import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPages, getShop } from "@/lib/store";
import { publicShop } from "@/lib/types";
import { ownerAccess } from "@/lib/security";
import { ChatPanel } from "@/components/chat-panel";
import { Brand } from "@/components/brand";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your chatbot is ready",
  robots: { index: false, follow: false },
};

/** What a shop owner sees when they open a demo link: their own chatbot, ready to keep. */
export default async function DemoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShop(slug);
  if (!shop) notFound();
  const [pages, canEdit] = await Promise.all([getPages(shop.id), ownerAccess(shop)]);
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const count = pages.filter((p) => !p.url.startsWith("welcly://")).length;
  const bot = shop.bot_name || "Mae";
  const starters = shop.starter_questions?.length ? shop.starter_questions : [];

  return (
    <div className="demo-page">
      <header className="public-header">
        <Brand />
        <a className="text-link" href={shop.site_url} target="_blank" rel="noopener noreferrer">
          {host}
        </a>
      </header>
      <main id="main" className="demo-grid">
        <section className="demo-copy">
          <p className="demo-kicker">Made from {host}</p>
          <h1>A chatbot for {shop.name}, built from your own website.</h1>
          <p>
            {bot} has read {count} public {count === 1 ? "page" : "pages"} on {host}. Ask it what your
            customers ask. It answers only from those pages, shows the page each answer came from, and
            says it doesn’t know when your site doesn’t say.
          </p>
          <ul className="demo-points">
            <li>Free to keep. No card.</li>
            <li>One line of code to put it on your site.</li>
            <li>Missed questions and visitor emails come to you.</li>
          </ul>
          {shop.owner_id ? (
            <p className="small muted">This chatbot already has an owner.</p>
          ) : (
            <div className="demo-actions">
              <Link
                className="btn"
                href={`/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}`}
              >
                Keep it, free
              </Link>
              {canEdit ? (
                <Link className="btn secondary" href={`/dashboard/${shop.slug}`}>
                  Change how it looks
                </Link>
              ) : null}
            </div>
          )}
          {!shop.owner_id ? (
            <p className="small muted">
              Not yours, or don’t want it? Ignore this page. A draft can only be kept for 7 days after it was made.
            </p>
          ) : null}
        </section>
        <section className="demo-chat" aria-label={`Try ${bot}`}>
          <ChatPanel shop={publicShop(shop)} prompts={starters} />
        </section>
      </main>
    </div>
  );
}
