import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { authClient } from "@/lib/supabase";
import { OpsDemos } from "@/components/ops-demos";
import { FUNNEL_STEPS, funnelNumbers, isOpsEmail, stepRate, type Funnel } from "@/lib/funnel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Funnel",
  robots: { index: false, follow: false },
};

function Column({ title, f }: { title: string; f: Funnel }) {
  return (
    <section className="ops-col" aria-label={title}>
      <h2>{title}</h2>
      <ol className="ops-funnel">
        {FUNNEL_STEPS.map(([key, label, hint], i) => {
          const n = Number(f[key] || 0);
          const prev = i ? Number(f[FUNNEL_STEPS[i - 1][0]] || 0) : null;
          const widest = Math.max(1, Number(f.tried || 0), Number(f.made || 0));
          return (
            <li key={key} title={hint}>
              <span className="ops-label">{label}</span>
              <span className="ops-bar" aria-hidden="true">
                <span style={{ width: `${Math.min(100, (100 * n) / widest)}%` }} />
              </span>
              <strong>{n}</strong>
              <span className="ops-rate">{stepRate(n, prev)}</span>
            </li>
          );
        })}
      </ol>
      {f.tried_failed ? (
        <p className="small muted">
          {f.tried_failed} of {f.tried} tries failed
          {f.median_ms ? `. A working try takes ${(f.median_ms / 1000).toFixed(1)} s (median)` : ""}.
        </p>
      ) : null}
    </section>
  );
}

export default async function OpsPage() {
  const auth = await authClient();
  const user = auth ? (await auth.auth.getUser()).data.user : null;
  if (!user) redirect("/login?next=/ops");
  // Anyone else gets an ordinary "not found": the page doesn't admit it exists.
  if (!isOpsEmail(user.email)) notFound();

  const [month, all] = await Promise.all([funnelNumbers(30), funnelNumbers(0)]);
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Funnel</h1>
          <p>From pasting a site to paying. Each percentage is out of the step above it.</p>
        </section>
        <section className="band is-tight">
          {!month || !all ? (
            <p>
              The funnel can’t be read yet. The database needs migration 023 (<code>site_attempts</code> and{" "}
              <code>ops_funnel</code>).
            </p>
          ) : (
            <>
              <div className="ops-grid">
                <Column title="Last 30 days" f={month} />
                <Column title="All time" f={all} />
              </div>
              <p className="small muted">
                “Pasted a site” counts from the day this page went live; the other steps count every
                chatbot ever made.
              </p>
              {month.fail_reasons.length ? (
                <>
                  <h2>Why tries failed (30 days)</h2>
                  <ul className="status-list">
                    {month.fail_reasons.map((r) => (
                      <li key={r.reason} className="is-down">
                        <strong>{r.reason}</strong>
                        <span>{r.n}</span>
                      </li>
                    ))}
                  </ul>
                  <h2>Latest failed sites</h2>
                  <ul className="status-list">
                    {month.recent_failures.map((r) => (
                      <li key={`${r.host}${r.at}`} className="is-down">
                        <strong>{r.host}</strong>
                        <span>
                          {new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          )}
        </section>
        <section className="band is-tight">
          <OpsDemos />
        </section>
      </main>
      <SiteFooter compact />
    </div>
  );
}
