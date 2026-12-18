"use client";
import { useSyncExternalStore } from "react";
import { busiestWindow, hourCounts, hourLabel } from "@/lib/insights";

const noop = () => () => {};
const MIN_CHATS = 20;

/**
 * When shoppers start chats, by hour of day in the owner's own time zone (so it renders on the
 * client only). Helps set office hours. Static bars, no motion.
 */
export function BusyHours({ timestamps }: { timestamps: string[] }) {
  const onClient = useSyncExternalStore(noop, () => true, () => false);
  // One or two chats don't make a pattern; wait for enough to say something true.
  if (timestamps.length < MIN_CHATS) return null;
  const counts = onClient ? hourCounts(timestamps) : Array.from({ length: 24 }, () => 0);
  const max = Math.max(1, ...counts);
  const window = onClient ? busiestWindow(counts) : null;

  return (
    <section className="studio-card busy-hours" aria-labelledby="busy-hours-title">
      <div className="studio-card-head">
        <h2 id="busy-hours-title">Busy hours</h2>
        <p className="small muted">{window ? `Busiest ${window}, your time` : " "}</p>
      </div>
      <ol className="busy-bars" aria-label="Chats started per hour of the day">
        {counts.map((n, h) => (
          <li key={h} title={`${hourLabel(h)}: ${n} ${n === 1 ? "chat" : "chats"}`}>
            <span className="sr-only">
              {hourLabel(h)}: {n} {n === 1 ? "chat" : "chats"}
            </span>
            <i aria-hidden="true" style={{ transform: `scaleY(${n ? Math.max(0.06, n / max) : 0.02})` }} />
          </li>
        ))}
      </ol>
      <p className="busy-axis small muted" aria-hidden="true">
        <span>12am</span>
        <span>6am</span>
        <span>12pm</span>
        <span>6pm</span>
        <span>12am</span>
      </p>
      <p className="small muted">
        From your last {timestamps.length} chats. Check the
        inbox around these hours to reply while shoppers are still on your site.
      </p>
    </section>
  );
}
