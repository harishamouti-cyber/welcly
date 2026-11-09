import type { Metadata } from "next";
import Link from "next/link";
import { ownedShop } from "@/lib/dashboard";
import { getPages } from "@/lib/store";
import { publicShop } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard-shell";
import { ChatPanel } from "@/components/chat-panel";
import { CopyBox } from "@/components/copy-box";
import { Arrow } from "@/components/brand";
import { appUrl } from "@/lib/config";
import type { SourcePage } from "@/lib/types";

function starterQuestions(pages: SourcePage[]) {
  const blob = pages.map((page) => `${page.title}\n${page.text}`).join("\n");
  const found: Array<[RegExp, string]> = [
    [/ship|deliver|canada/i, "Do you ship to Canada?"],
    [/hour|open|tuesday|monday|sunday/i, "What are your opening hours?"],
    [/return|refund/i, "Can I return something?"],
    [/dog|visit/i, "Are dogs welcome?"],
  ];
  const picks = found
    .filter(([pattern]) => pattern.test(blob))
    .map(([, q]) => q);
  if (!picks.length && pages[0]) picks.push(`What is on ${pages[0].title}?`);
  return picks.slice(0, 3);
}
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
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const prompts = starterQuestions(pages);
  return (
    <DashboardShell shop={shop} active="">
      <section className="arrival">
        <p className="small">
          {shop.crawl_status === "running"
            ? "Still reading your site…"
            : "Your clerk is ready"}
        </p>
        <h1>{shop.name}</h1>
        <p className="arrival-host">{host}</p>
        <dl>
          <div>
            <dt>Pages read</dt>
            <dd>
              {shop.crawl_status === "running"
                ? `${shop.crawl_pages_done || pages.length} / ${shop.crawl_pages_total || "…"}`
                : pages.length}
            </dd>
          </div>
          <div>
            <dt>Public link</dt>
            <dd>
              <Link href={`/a/${slug}`}>Open the clerk</Link>
            </dd>
          </div>
          <div>
            <dt>Next</dt>
            <dd>
              <Link href={`/dashboard/${slug}/embed`}>
                Put it on your site
                <Arrow />
              </Link>
            </dd>
          </div>
        </dl>
        <CopyBox text={`${appUrl}/a/${slug}`} label="Copy public link" />
      </section>
      <div className="dashboard-heading">
        <div>
          <h2>Meet your new helping hand.</h2>
          <p>
            Ask a question you hear often. Every answer should come from your
            pages.
          </p>
        </div>
      </div>
      <div className="preview-grid">
        <div>
          <ChatPanel
            shop={publicShop(shop)}
            prompts={prompts}
            autoAsk={prompts[0]}
          />
        </div>
        <section className="source-list">
          <h2>What your clerk has read</h2>
          <p className="small muted">
            {pages.length} public {pages.length === 1 ? "page" : "pages"} from
            your website.
          </p>
          {pages.map((page, index) => (
            <details key={page.id}>
              <summary>
                <span className="source-index">
                  {String(index + 1).padStart(2, "0")}
                </span>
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
