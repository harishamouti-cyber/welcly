import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import type { OneThing } from "@/lib/one-thing";

/**
 * Studio home, first thing once setup is done: the single most valuable fix this week, chosen
 * across every report (one-thing.ts). Same place and look as the setup's next step, so Studio
 * always opens on exactly one thing to do.
 */
export function OneThingCard({ thing, bot }: { thing: OneThing | null; bot: string }) {
  if (!thing)
    return (
      <section className="next-step" aria-labelledby="one-thing-title">
        <p className="small muted">This week</p>
        <h2 id="one-thing-title">
          <CheckCircle size={22} weight="fill" aria-hidden="true" /> Nothing needs you
        </h2>
        <p className="next-step-detail">
          {bot} answered everything shoppers asked, and your pages agree with each other. Check back next week.
        </p>
      </section>
    );
  const Icon = thing.action.external ? ArrowUpRight : ArrowRight;
  return (
    <section className="next-step" aria-labelledby="one-thing-title">
      <p className="small muted">The one thing to do this week · {thing.kind}</p>
      <h2 id="one-thing-title">{thing.title}</h2>
      <p className="next-step-detail">{thing.why}</p>
      {thing.action.external ? (
        <a className="btn" href={thing.action.href} target="_blank" rel="noopener noreferrer">
          {thing.action.label}
          <Icon size={16} weight="bold" aria-hidden="true" />
        </a>
      ) : (
        <Link className="btn" href={thing.action.href}>
          {thing.action.label}
          <Icon size={16} weight="bold" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
