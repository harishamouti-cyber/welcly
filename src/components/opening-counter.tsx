"use client";
import { useEffect, useState } from "react";

/**
 * The wait between pasting a website and opening Studio. A calm full-screen moment: the real
 * address, a progress bar, three steps that tick from waiting to working to done, the seconds so
 * far, and page titles as soon as the server returns them. Transform and opacity only.
 */
const STAGES = [
  ["Reading your public pages", "Only this site. Nothing behind a login."],
  [
    "Finding products, prices and policies",
    "Taken from your pages, never invented.",
  ],
  ["Preparing its first answers", "So you can see it working straight away."],
] as const;

export function OpeningCounter({
  host,
  titles,
  pagesDone,
  pagesTotal,
  visible,
}: {
  host: string;
  titles: string[];
  pagesDone: number;
  pagesTotal: number;
  visible: boolean;
}) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const started = Date.now();
    const id = window.setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      250,
    );
    return () => window.clearInterval(id);
  }, [visible]);

  if (!visible) return null;

  const finished = titles.length > 0;
  // Steps advance on a gentle clock until the server answers, then all complete.
  const stage = finished
    ? STAGES.length
    : Math.min(STAGES.length - 1, Math.floor(seconds / 6));
  const progress = finished
    ? 1
    : Math.min(0.92, 0.08 + (1 - Math.exp(-seconds / 18)) * 0.84);
  const shown = titles.slice(0, 6);

  return (
    <div className="wl" role="status" aria-live="polite">
      <div className="wl-card">
        <p className="wl-kicker">Setting up your chatbot</p>
        <h2 className="wl-host">
          {finished ? "Ready: " : "Reading "}
          <span>{host || "your site"}</span>
        </h2>
        <div className="wl-meter" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
        <ol className="wl-steps">
          {STAGES.map(([label, hint], i) => {
            const state = i < stage ? "done" : i === stage ? "now" : "next";
            return (
              <li key={label} className={`is-${state}`}>
                <span className="wl-dot" aria-hidden="true" />
                <span>
                  <strong>{label}</strong>
                  <em>{hint}</em>
                </span>
              </li>
            );
          })}
        </ol>
        {shown.length ? (
          <ul className="wl-titles" aria-label="Pages read">
            {shown.map((t, i) => (
              <li key={`${i}-${t}`} style={{ animationDelay: `${i * 0.08}s` }}>
                {t}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="wl-time">
          {finished
            ? `${pagesDone || shown.length} pages read${pagesTotal ? ` of ${pagesTotal} found` : ""}. Opening your Studio.`
            : `${seconds}s. Usually under a minute.`}
        </p>
      </div>
    </div>
  );
}
