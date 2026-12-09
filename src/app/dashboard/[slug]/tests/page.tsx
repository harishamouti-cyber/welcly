import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { listTests, testStreak } from "@/lib/answer-tests";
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
  const runs = shop.setup?.test_runs || [];
  const streak = testStreak(runs);
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <DashboardShell shop={shop} active="/tests">
      <div className="dashboard-heading">
        <h1>Answer tests</h1>
        <p>
          Save the questions that matter and what a good answer looks like. Run them any time; they
          run again by themselves after every resync, so a changed page never breaks an answer
          quietly.
        </p>
      </div>
      {runs.length ? (
        <section className="test-history" aria-labelledby="test-history-title">
          <h2 id="test-history-title" className="sr-only">
            Test history
          </h2>
          <ol className="test-history-strip" aria-label={`Last ${runs.length} runs`}>
            {runs.map((r) => (
              <li
                key={r.at}
                className={r.total && r.passed === r.total ? "is-pass" : "is-fail"}
                title={`${day(r.at)}: ${r.passed} of ${r.total} passed`}
              >
                <span className="sr-only">
                  {day(r.at)}: {r.passed} of {r.total} passed
                </span>
              </li>
            ))}
          </ol>
          <p className="small">
            {streak
              ? streak.runs === 1
                ? `Everything passed in the last run (${day(streak.since)}).`
                : `Everything has passed in the last ${streak.runs} runs, since ${day(streak.since)}.`
              : `The last run had ${runs[runs.length - 1].total - runs[runs.length - 1].passed} failing. Fix those answers and run again.`}
          </p>
        </section>
      ) : null}
      <TestsPanel slug={slug} tests={tests} />
      <section className="studio-card" aria-labelledby="tests-download">
        <h2 id="tests-download">Download your tests</h2>
        <p className="small muted">
          Your saved tests and the questions visitors asked that it couldn’t answer (names and
          emails removed), as one file. Useful for a developer checking changes.
        </p>
        <a
          className="btn secondary"
          href={`/api/shops/${slug}/eval-export`}
          download={`welcly-${slug}-evals.json`}
        >
          Download tests (JSON)
        </a>
      </section>
    </DashboardShell>
  );
}
