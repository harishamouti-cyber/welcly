"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

/**
 * The wait between pasting a website and opening Studio.
 *
 * Left: the real address, a progress bar, three steps and the seconds so far.
 * Right: a small browser window on the shop's address. The path in the address bar cycles through
 * the pages Welcly looks for, a highlight sweeps the page and single sentences get marked, the way
 * answers are quoted from pages. A "Checking for" list ticks off as the steps advance (what Welcly
 * looks for, never a claim about what it found). When the server answers, the page turns into the
 * chatbot's first hello with the real page titles as sources.
 *
 * Rendered through a portal on <body>: the homepage hero is transformed by GSAP and clips its
 * overflow, which would trap a position: fixed overlay inside it. Transform and opacity only;
 * still under reduced motion.
 */
const STAGES = [
  ["Reading your public pages", "Only this site. Nothing behind a login."],
  ["Finding products, prices and policies", "Taken from your pages, never invented."],
  ["Preparing its first answers", "So you can see it working straight away."],
] as const;

/** What each step looks for, ticked when that step is done. */
const CHECKING: Array<[string, number]> = [
  ["Pages and links", 0],
  ["Products and prices", 1],
  ["Delivery and returns", 1],
  ["Opening hours and contact", 1],
  ["First test questions", 2],
];

/** Paths shown in the address bar. Labelled "looking for", not "found". */
const PATHS = ["/", "/products", "/shipping", "/returns", "/faq", "/contact", "/about"];

const TIPS = [
  "It answers only from your own pages. If they don’t say it, it says so and takes the shopper’s email.",
  "Every answer shows the page it came from, so shoppers can check it.",
  "Shoppers can write in their own language and get answers in it.",
  "You can teach it the right answer in one click from your inbox.",
  "It re-reads your site on a schedule, so prices and stock stay current.",
];

const LINES = [92, 70, 84, 58, 76, 64];
const GLYPHS = "abcdefghijklmnopqrstuvwxyz";

const REDUCED = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

/** Swaps letters briefly before settling on the real path. */
function useDecoded(text: string, reduced: boolean) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    const total = 8;
    const id = window.setInterval(() => {
      frame += 1;
      const settled = Math.floor((frame / total) * text.length);
      setShown(
        text
          .split("")
          .map((ch, i) =>
            i < settled || ch === "/" ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
          )
          .join(""),
      );
      if (frame >= total) {
        window.clearInterval(id);
        setShown(text);
      }
    }, 40);
    return () => window.clearInterval(id);
  }, [text, reduced]);
  return reduced ? text : shown;
}

export function OpeningCounter({
  host,
  titles,
  visible,
  pagesDone,
  pagesTotal,
}: {
  host: string;
  titles: string[];
  visible: boolean;
  pagesDone?: number;
  pagesTotal?: number;
}) {
  const [seconds, setSeconds] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!visible) return;
    const started = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => window.clearInterval(id);
  }, [visible]);

  // Keep the page behind still while the overlay is up.
  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  const finished = titles.length > 0;
  const path = finished ? "/" : PATHS[Math.floor(seconds / 2) % PATHS.length];
  const decoded = useDecoded(path, reduced);

  // Only ever shown after a click, so document exists; the guard keeps server renders safe.
  if (!visible || typeof document === "undefined") return null;

  // Steps advance on a gentle clock until the server answers, then all complete.
  const stage = finished ? STAGES.length : Math.min(STAGES.length - 1, Math.floor(seconds / 6));
  const progress = finished ? 1 : Math.min(0.92, 0.08 + (1 - Math.exp(-seconds / 18)) * 0.84);
  const shown = titles.slice(0, 5);
  const tip = TIPS[Math.floor(seconds / 7) % TIPS.length];
  const marked = Math.floor(seconds / 2) % LINES.length;
  const site = host || "your site";

  return createPortal(
    <div className="wl" data-finished={finished || undefined}>
      {/* Screen readers hear each step once, not the ticking seconds or rotating tips. */}
      <p className="sr-only" role="status" aria-live="polite">
        {finished ? `Ready. ${shown.length} pages read. Opening your Studio.` : `${STAGES[stage][0]}…`}
      </p>
      <div className="wl-card">
        <div className="wl-main">
          <p className="wl-kicker">Setting up your chatbot</p>
          <h2 className="wl-host">
            {finished ? "Ready: " : "Reading "}
            <span>{site}</span>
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
          <p className="wl-time">
            {finished
              ? `${pagesDone || shown.length} pages read${pagesTotal && pagesTotal > (pagesDone || 0) ? ` of ${pagesTotal} found` : ""}. Opening your Studio.`
              : seconds >= 40
                ? `${seconds}s. Bigger sites take a little longer. Still reading.`
                : `${seconds}s. Usually under a minute.`}
          </p>
        </div>

        <div className={`wl-browser${finished ? " is-finished" : ""}`}>
          <div className="wl-bar" aria-hidden="true">
            <span className="wl-lights">
              <i />
              <i />
              <i />
            </span>
            <span className="wl-address">
              <b>{host || "your-site.com"}</b>
              <span className="wl-path">{decoded === "/" ? "" : decoded}</span>
            </span>
          </div>
          <div className="wl-page">
            {finished ? (
              <div className="wl-hello">
                <p className="wl-bubble">
                  Hi! Ask me anything about {site}. I answer only from its pages.
                </p>
                <ul className="wl-titles" aria-label="Pages read">
                  {shown.map((t, i) => (
                    <li key={`${i}-${t}`} style={{ animationDelay: `${0.15 + i * 0.07}s` }}>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="wl-sketch" aria-hidden="true">
                <span className="wl-scan" />
                <span className="wl-hero" />
                {LINES.map((w, i) => (
                  <span
                    key={i}
                    className={`wl-line${i === marked ? " is-marked" : ""}`}
                    style={{ width: `${w}%` }}
                  />
                ))}
                <span className="wl-tiles">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="wl-quote" key={marked} style={{ top: `${64 + marked * 18}px` }}>
                  quoted
                </span>
              </div>
            )}
          </div>
          <div className="wl-checking" aria-hidden="true">
            <p>{finished ? "Checked" : "Checking for"}</p>
            <ul>
              {CHECKING.map(([label, step]) => {
                const done = step < stage;
                return (
                  <li key={label} className={done ? "is-done" : step === stage ? "is-now" : ""}>
                    <span className="wl-tick">{done ? "✓" : ""}</span>
                    {label}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {!finished ? (
          <p className="wl-tip" key={tip} aria-hidden="true">
            <span>While you wait:</span> {tip}
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
