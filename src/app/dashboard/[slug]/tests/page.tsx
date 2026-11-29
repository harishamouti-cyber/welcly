import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { listTests } from "@/lib/answer-tests";
import { TestsPanel } from "@/components/tests-panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Answer tests",
  robots: { index: false, follow: false },
};

export default async function TestsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const tests = await listTests(shop.id);
  return (
    <DashboardShell shop={shop} active="/tests">
      <div className="dashboard-heading">
        <p className="small muted">Check before visitors do</p>
        <h1>Answer tests</h1>
        <p>
          Save the questions that matter and what a good answer looks like. Run them any time; they
          run again by themselves after every resync, so a changed page never breaks an answer
          quietly.
        </p>
      </div>
      <TestsPanel slug={slug} tests={tests} />
      <section className="studio-card" aria-label="Export eval dataset">
        <h2>Continuous eval regression export</h2>
        <p className="small muted">
          Download your saved tests plus anonymized missed visitor questions as JSON to run
          against future changes before deploying.
        </p>
        <a
          className="btn secondary"
          href={`/api/shops/${slug}/eval-export`}
          download={`welcly-${slug}-evals.json`}
        >
          Export regression evals (JSON)
        </a>
      </section>
    </DashboardShell>
  );
}
