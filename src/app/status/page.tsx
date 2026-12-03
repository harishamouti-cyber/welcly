import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { runHealthChecks } from "@/lib/health";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Status",
  description: "Whether Welcly chatbots are answering right now.",
  alternates: { canonical: "/status" },
};

export default async function StatusPage() {
  const { ok, checks, at } = await runHealthChecks();
  const degraded = ok && checks.some((c) => !c.ok);
  const headline = !ok
    ? "Some chatbots may not be answering right now."
    : degraded
      ? "Chatbots are answering, from page text only."
      : "All chatbots are answering.";
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>Status</h1>
          <p className={`status-headline ${!ok ? "is-down" : degraded ? "is-degraded" : "is-up"}`}>
            <span aria-hidden="true" className="status-dot" /> {headline}
          </p>
        </section>
        <section className="band is-tight" aria-labelledby="status-checks">
          <h2 id="status-checks" className="sr-only">
            Checks
          </h2>
          <ul className="status-list">
            {checks.map((c) => (
              <li key={c.name} className={c.ok ? "is-up" : c.name === "AI model" ? "is-degraded" : "is-down"}>
                <strong>{c.name}</strong>
                <span>{c.ok ? c.detail.charAt(0).toUpperCase() + c.detail.slice(1) : `Problem: ${c.detail}`}</span>
              </li>
            ))}
          </ul>
          <p className="small muted">
            Checked{" "}
            {new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC,
            when this page loaded. Reload to check again. A monitor also checks every hour.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
