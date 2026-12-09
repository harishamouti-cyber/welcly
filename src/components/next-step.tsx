import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { SetupStep } from "@/lib/setup";

/** Studio home, first thing: the one thing to do next, with how far along setup is. */
export function NextStep({ steps }: { steps: SetupStep[] }) {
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
      <p className="next-step-detail">{next.detail}</p>
      <Link className="btn" href={next.href}>
        {next.action}
        <ArrowRight size={16} weight="bold" aria-hidden="true" />
      </Link>
    </section>
  );
}
