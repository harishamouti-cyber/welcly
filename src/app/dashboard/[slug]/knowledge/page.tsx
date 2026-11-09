import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { listKnowledge } from "@/lib/feature-store";
import { KnowledgePanel } from "@/components/knowledge-panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Extra knowledge",
  robots: { index: false, follow: false },
};

export default async function KnowledgePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const docs = await listKnowledge(shop.id);
  return (
    <DashboardShell shop={shop} active="/knowledge">
      <div className="dashboard-heading">
        <p className="small muted">Beyond the website</p>
        <h1>Extra knowledge</h1>
        <p>
          Upload text, paste PDF content, or write custom Q&A. It joins the same
          grounded index as your pages.
        </p>
      </div>
      <KnowledgePanel slug={slug} docs={docs} />
    </DashboardShell>
  );
}
