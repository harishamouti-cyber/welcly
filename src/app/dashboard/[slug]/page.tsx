import type { Metadata } from "next";
import Link from "next/link";
import { ownedShop } from "@/lib/dashboard";
import { getLeads, getPages } from "@/lib/store";
import { publicShop } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard-shell";
import { ChatPanel } from "@/components/chat-panel";
import { CopyBox } from "@/components/copy-box";
import { CrawlProgress } from "@/components/crawl-progress";
import { ResyncPanel } from "@/components/resync-panel";
import { Arrow } from "@/components/brand";
import { appUrl } from "@/lib/config";
import { groupPages, starterQuestions } from "@/lib/page-kinds";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your chatbot",
  robots: { index: false, follow: false },
};

const KIND_LABEL: Record<string, string> = {
  products: "Products",
  policies: "Policies",
  pages: "Pages",
};

export default async function Preview({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const [pages, leads] = await Promise.all([
    getPages(shop.id),
    getLeads(shop.id),
  ]);
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const prompts = starterQuestions(pages);
  const groups = groupPages(pages);
  const publicLink = `${appUrl}/a/${slug}`;
  const running =
    shop.crawl_status === "running" || shop.crawl_status === "pending";

  return (
    <DashboardShell shop={shop} active="">
      <section className="arrival arrival-rich">
        <div className="arrival-mae-status">
          <span className="status-dot" aria-hidden="true" />
          <p className="small">
            {running ? "Mae is still reading…" : "Mae is ready"}
          </p>
        </div>
        <h1>{shop.name}</h1>
        <p className="arrival-host">Mae for {host}</p>

        <CrawlProgress
          slug={slug}
          initial={{
            status: shop.crawl_status || "ready",
            done: shop.crawl_pages_done || pages.length,
            total: shop.crawl_pages_total || pages.length,
            titles: pages
              .slice()
              .reverse()
              .map((p) => p.title)
              .slice(0, 5),
          }}
        />

        <ol className="mae-next-steps" aria-label="Next steps with Mae">
          <li>
            <span className="mae-step-n">1</span>
            <div>
              <h2>Preview Mae</h2>
              <p>Ask a question below. Every answer should come from your pages.</p>
              <a className="btn" href="#mae-preview">
                Jump to preview
                <Arrow />
              </a>
            </div>
          </li>
          <li>
            <span className="mae-step-n">2</span>
            <div>
              <h2>Copy your link</h2>
              <p>Share Mae anywhere — email, bio, or social.</p>
              <div className="arrival-link-card">
                <CopyBox
                  text={publicLink}
                  label="Copy public link"
                  openHref={`/a/${slug}`}
                  variant="inline"
                />
              </div>
            </div>
          </li>
          <li>
            <span className="mae-step-n">3</span>
            <div>
              <h2>Add Mae to your site</h2>
              <p>One script for Shopify, Wix, WordPress, or plain HTML.</p>
              <Link className="btn secondary" href={`/dashboard/${slug}/embed`}>
                Open install steps
                <Arrow />
              </Link>
            </div>
          </li>
        </ol>
      </section>

      <ResyncPanel
        slug={slug}
        interval={shop.resync_interval || "off"}
        lastSynced={shop.last_synced_at || shop.catalog_fetched_at}
      />

      {prompts.length > 0 && (
        <section className="suggest-strip" aria-label="Suggested questions">
          <p className="small muted">Try asking</p>
          <ul>
            {prompts.map((q) => (
              <li key={q}>
                <span>“{q}”</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="dashboard-heading" id="mae-preview">
        <div>
          <p className="small muted">Studio preview</p>
          <h2>Meet Mae.</h2>
          <p>
            Ask a question you hear often. Every answer should come from your
            pages.
          </p>
        </div>
      </div>

      <div className="preview-grid">
        <div>
          {pages.length === 0 && !running ? (
            <div className="empty-state" role="status">
              <h3>No pages yet</h3>
              <p>
                Mae needs at least one public page. Re-crawl your site, or add
                a note under Knowledge.
              </p>
              <Link className="btn" href={`/dashboard/${slug}/knowledge`}>
                Add knowledge
                <Arrow />
              </Link>
            </div>
          ) : (
            <ChatPanel
              shop={publicShop(shop)}
              prompts={prompts}
              autoAsk={prompts[0]}
            />
          )}
        </div>

        <div className="dashboard-side">
          <section className="source-groups">
            <h2>What Mae has read</h2>
            <p className="small muted">
              {pages.length} public {pages.length === 1 ? "page" : "pages"} from
              your website
              {running ? " — still growing." : "."}
            </p>
            {(
              ["products", "policies", "pages"] as const
            ).map((kind) =>
              groups[kind].length ? (
                <div key={kind} className="source-group">
                  <h3>
                    {KIND_LABEL[kind]}
                    <span>{groups[kind].length}</span>
                  </h3>
                  <ul>
                    {groups[kind].slice(0, 8).map((page) => (
                      <li key={page.id}>
                        <a
                          href={page.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {page.title}
                        </a>
                      </li>
                    ))}
                    {groups[kind].length > 8 ? (
                      <li className="muted small">
                        +{groups[kind].length - 8} more
                      </li>
                    ) : null}
                  </ul>
                </div>
              ) : null,
            )}
            <div className="source-note">
              <h3>If something is missing</h3>
              <p>
                Add it to a public page on your website. Mae keeps reading
                while the crawl is open; a later re-crawl picks up new pages.
              </p>
            </div>
          </section>

          <section className="recent-leads">
            <div className="recent-leads-head">
              <h2>Recent leads</h2>
              <Link className="text-link" href={`/dashboard/${slug}/leads`}>
                All leads
                <Arrow />
              </Link>
            </div>
            {leads.length ? (
              <ul>
                {leads.slice(0, 4).map((lead) => (
                  <li key={lead.id}>
                    <a href={`mailto:${lead.email}`}>{lead.email}</a>
                    <span>
                      {lead.kind === "visit" ? "Visit" : "Email"} ·{" "}
                      {new Date(lead.created_at).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        timeZone: "UTC",
                      })}
                    </span>
                    <p>{lead.note || "No question included."}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">
                When a visitor leaves an email, it will show up here.
              </p>
            )}
          </section>

          <Link className="btn" href={`/dashboard/${slug}/embed`}>
            Put it on your site
            <Arrow />
          </Link>
        </div>
      </div>
    </DashboardShell>
  );
}
