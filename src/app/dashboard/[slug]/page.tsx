import type { Metadata } from "next";
import Link from "next/link";
import { ownedShop } from "@/lib/dashboard";
import { getPages } from "@/lib/store";
import { publicShop } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard-shell";
import { ChatPanel } from "@/components/chat-panel";
import { Arrow } from "@/components/brand";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your counter",
  robots: { index: false, follow: false },
};
export default async function Preview({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug),
    pages = await getPages(shop.id);
  return (
    <DashboardShell shop={shop} active="">
      <div className="dashboard-heading">
        <div>
          <p className="small muted">Your clerk is ready</p>
          <h1>Meet your new helping hand.</h1>
          <p>
            Ask a question you hear often. Every answer should come from your
            pages.
          </p>
        </div>
      </div>
      <div className="preview-grid">
        <div>
          <ChatPanel shop={publicShop(shop)} />
        </div>
        <section className="source-list">
          <h2>What your clerk has read</h2>
          <p className="small muted">
            {pages.length} public {pages.length === 1 ? "page" : "pages"} from
            your website.
          </p>
          {pages.map((page) => (
            <details key={page.id}>
              <summary>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M6 3h8l4 4v14H6V3Zm7 0v5h5M9 12h6M9 16h6"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                </svg>
                <span>{page.title}</span>
                <span aria-hidden="true">+</span>
              </summary>
              <p>{page.text.slice(0, 2000)}</p>
              <a
                className="text-link"
                href={page.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open source page
                <Arrow diagonal />
              </a>
            </details>
          ))}
          <div className="source-note">
            <h3>If something is missing</h3>
            <p>
              Add it to a public page on your website, then create a fresh
              clerk. Your clerk will say it does not know until that answer is
              in its sources.
            </p>
          </div>
          <Link className="btn" href={`/dashboard/${slug}/embed`}>
            Put it on your site
            <Arrow />
          </Link>
        </section>
      </div>
    </DashboardShell>
  );
}
