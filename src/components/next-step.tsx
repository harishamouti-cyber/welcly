import Link from "next/link";
import { ArrowRight, CheckCircle, Circle } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import type { SetupStep } from "@/lib/setup";

/** Studio home, first thing: the one thing to do next, with how far along setup is. */
export function NextStep({
  steps,
  customize,
}: {
  steps: SetupStep[];
  /** Shown in place of the button when the next step is "make it yours" (answered right here). */
  customize?: ReactNode;
}) {
  const next = steps.find((s) => !s.done);
  if (!next) return null;
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="next-step" aria-labelledby="next-step-title">
      <div className="next-step-progress" role="img" aria-label={`${done} of ${steps.length} steps done`}>
        {steps.map((s) => (
          <span key={s.id} className={s.done ? "is-done" : s === next ? "is-next" : undefined} />
        ))}
      </div>
      <p className="small muted">
        Step {steps.indexOf(next) + 1} of {steps.length}
      </p>
      <h2 id="next-step-title">{next.title}</h2>
      {next.id === "customize" && customize ? (
        <>
          <p className="next-step-detail">Three quick questions. You can change any of it later.</p>
          {customize}
        </>
      ) : (
        <>
          <p className="next-step-detail">{next.detail}</p>
          <Link className="btn" href={next.href}>
            {next.action}
            <ArrowRight size={16} weight="bold" aria-hidden="true" />
          </Link>
        </>
      )}
      <details className="next-step-all">
        <summary>See all {steps.length} steps</summary>
        <ol>
          {steps.map((st) => (
            <li key={st.id} className={st.done ? "is-done" : undefined}>
              {st.done ? (
                <CheckCircle size={18} weight="fill" aria-hidden="true" />
              ) : (
                <Circle size={18} aria-hidden="true" />
              )}
              <span>
                <span className="sr-only">{st.done ? "Done: " : "To do: "}</span>
                {st.title}
              </span>
              {!st.done && st !== next ? (
                <Link className="text-link small" href={st.href}>
                  {st.action}
                </Link>
              ) : null}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
