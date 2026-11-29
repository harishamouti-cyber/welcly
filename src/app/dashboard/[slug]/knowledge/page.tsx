import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { listKnowledge } from "@/lib/feature-store";
import { KnowledgePanel } from "@/components/knowledge-panel";
import { PageList } from "@/components/page-list";
import { KnowledgeUpload } from "@/components/knowledge-upload";
import { KnowledgeImport } from "@/components/knowledge-import";
import { getPages } from "@/lib/store";
import { pageKind } from "@/lib/page-kinds";

const KIND: Record<string, string> = { products: "Product", policies: "Policy", pages: "Page" };

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Knowledge",
  robots: { index: false, follow: false },
};

export default async function KnowledgePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const [docs, pages] = await Promise.all([listKnowledge(shop.id), getPages(shop.id)]);
  return (
    <DashboardShell shop={shop} active="/knowledge">
      <div className="dashboard-heading">
        <h1>Knowledge</h1>
        <p>
          Everything your chatbot may answer from: the pages it read on your site, and anything you
          add here.
        </p>
      </div>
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
      <KnowledgeUpload slug={slug} />
      <KnowledgeImport slug={slug} />
      <KnowledgePanel slug={slug} docs={docs} />
    </DashboardShell>
  );
}
