import Link from "next/link";
import { KnowledgeAdd } from "@/components/knowledge-add";
import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { listKnowledge } from "@/lib/feature-store";
import { KnowledgePanel } from "@/components/knowledge-panel";
import { PageList } from "@/components/page-list";
import { KnowledgeUpload } from "@/components/knowledge-upload";
import { KnowledgeImport } from "@/components/knowledge-import";
import { getPages } from "@/lib/store";
import { pageKind, summarizeLearned, TOPIC_TEMPLATES, topicTemplate } from "@/lib/page-kinds";
import { ResyncPanel } from "@/components/resync-panel";

const KIND: Record<string, string> = { products: "Product", policies: "Policy", pages: "Page" };

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Knowledge",
  robots: { index: false, follow: false },
};

export default async function KnowledgePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ add?: string }>;
}) {
  const { slug } = await params;
  const prefill = topicTemplate((await searchParams).add);
  const shop = await ownedShop(slug);
  const [docs, pages] = await Promise.all([listKnowledge(shop.id), getPages(shop.id)]);
  const bot = shop.bot_name || "Mae";
  const learned = summarizeLearned(pages, shop.catalog || []);
  return (
    <DashboardShell shop={shop} active="/knowledge">
      <div className="dashboard-heading">
        <h1>Knowledge</h1>
        <p>
          Everything your chatbot may answer from: the pages it read on your site, and anything you
          add here.
        </p>
      </div>
      <section className="studio-card" aria-labelledby="learned-title">
        <h2 id="learned-title">What {bot} learned</h2>
        <p className="small muted">
          {learned.pagesCount} {learned.pagesCount === 1 ? "page" : "pages"} read
          {learned.productsCount
            ? ` and ${learned.productsCount.toLocaleString("en-GB")} ${learned.productsCount === 1 ? "product" : "products"} found.`
            : "."}
        </p>
        {learned.found.length ? (
          <p className="small">
            <strong>Found:</strong> {learned.found.join(", ")}.
          </p>
        ) : null}
        {learned.missing.length ? (
          <p className="small muted">
            <strong>Not found yet.</strong> Add what shoppers will ask about:
          </p>
        ) : null}
        {learned.missing.length ? (
          <ul className="topic-chips">
            {learned.missing.map((label) => (
              <li key={label}>
                <Link
                  className="btn secondary small"
                  href={`/dashboard/${slug}/knowledge?add=${TOPIC_TEMPLATES[label]?.key || "faq"}#add-knowledge`}
                  scroll={false}
                >
                  + {label}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {shop.setup?.last_changes ? (
          <p className="small">
            <strong>
              Last re-read
              {shop.setup.last_changes_at
                ? `, ${new Date(shop.setup.last_changes_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`
                : ""}
              :
            </strong>{" "}
            {shop.setup.last_changes}
          </p>
        ) : null}
      </section>
      <ResyncPanel
        slug={slug}
        interval={shop.resync_interval || "off"}
        lastSynced={shop.last_synced_at || shop.catalog_fetched_at}
      />
      <PageList
        slug={slug}
        excluded={shop.excluded_paths || []}
        pages={pages.filter((p) => !p.url.startsWith("welcly://")).map((p) => ({
          id: p.id,
          title: p.title,
          url: p.url,
          kind: KIND[pageKind(p.url, p.title)],
          chars: p.text.length,
        }))}
      />
      <div className="dashboard-heading">
        <h2>Add something that isn’t on your site</h2>
        <p>Text, a price list, or a question and its answer. It is used exactly like your pages.</p>
      </div>
      <KnowledgeAdd
        write={<KnowledgePanel key={prefill?.key || "blank"} slug={slug} docs={docs} part="form" prefill={prefill} />}
        upload={<KnowledgeUpload slug={slug} />}
        importer={<KnowledgeImport slug={slug} />}
      />
      <KnowledgePanel slug={slug} docs={docs} part="list" />
    </DashboardShell>
  );
}
