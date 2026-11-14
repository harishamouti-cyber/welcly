import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { getUnansweredQuestions } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Unanswered questions",
  robots: { index: false, follow: false },
};
export default async function Questions({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params,
    shop = await ownedShop(slug, "/questions"),
    questions = await getUnansweredQuestions(shop.id);
  return (
    <DashboardShell shop={shop} active="/questions">
      <div className="dashboard-heading">
        <p className="small muted">The gaps worth filling</p>
        <h1>Questions it couldn’t answer.</h1>
        <p>
          When your clerk didn’t find the answer on your pages, the question
          waits here. Add these to your website and it will answer them next
          time.
        </p>
      </div>
      {questions.length ? (
        <div className="leads-list">
          {questions.map((q) => (
            <article key={q.id}>
              <div>
                <span className="lead-kind">Couldn’t answer</span>
                <time dateTime={q.created_at}>
                  {new Date(q.created_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
              </div>
              <p>“{q.content}”</p>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" stroke="currentColor" />
            <path
              d="M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.6.2-1 .8-1 1.4v.2"
              stroke="currentColor"
              strokeLinecap="round"
            />
            <circle cx="11.7" cy="16.3" r="0.6" fill="currentColor" />
          </svg>
          <h2>Nothing unanswered yet.</h2>
          <p>
            When a visitor asks something your pages don’t cover, you’ll find
            the question here.
          </p>
        </div>
      )}
    </DashboardShell>
  );
}
