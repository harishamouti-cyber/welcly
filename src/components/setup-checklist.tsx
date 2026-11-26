import Link from "next/link";
import type { SetupStep } from "@/lib/setup";

/** The Studio home: what is done, and the one next thing to do. */
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  const pct = Math.round((done / steps.length) * 100);
  return (
    <section className="setup" aria-labelledby="setup-title">
      <div className="setup-head">
        <div
          className="setup-ring"
          role="img"
          aria-label={`${done} of ${steps.length} steps done`}
          style={{ "--pct": `${pct}%` } as React.CSSProperties}
        >
          <span>
            {done}/{steps.length}
          </span>
        </div>
        <div>
          <h2 id="setup-title">{next ? "Get it live" : "Everything is set up"}</h2>
          <p className="small muted">
            {next
              ? `Next: ${next.title.toLowerCase()}.`
              : "Your chatbot is answering on your site. Missed questions show up under Conversations."}
          </p>
        </div>
      </div>
      <ol className="setup-steps">
        {steps.map((step) => (
          <li key={step.id} className={step.done ? "is-done" : step === next ? "is-next" : undefined}>
            <span className="setup-check" aria-hidden="true">
              {step.done ? (
                <svg viewBox="0 0 16 16" width="12" height="12">
                  <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
            </span>
            <div>
              <h3>
                {step.title}
                {step.done ? <span className="sr-only"> (done)</span> : null}
              </h3>
              <p className="small muted">{step.detail}</p>
            </div>
            {!step.done || step.id === "test" ? (
              <Link className={step === next ? "btn" : "btn secondary"} href={step.href}>
                {step.action}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
