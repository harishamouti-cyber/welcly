"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  EMPTY_PROGRESS,
  progressOf,
  stageOf,
  type LiveProgress,
} from "@/lib/create-progress";

/**
 * The wait between pasting a website and opening Studio.
 *
 * Driven by real events streamed from the create route (see lib/create-progress.ts): the page
 * title it read, how many products the catalog has, the links it found. Nothing is shown before
 * it happens. If the stream is not available, the steps fall back to a gentle clock.
 *
 * Left: the shop address set large (letters rise from a mask), two rolling counters, a thin
 * progress line and three quiet steps. Right: a small browser whose address bar visits the real
 * paths found, with a feed of what was read. When ready, the chatbot says hello, then the
 * browser card expands to fill the screen and Studio opens underneath.
 *
 * Rendered through a portal on <body>: the homepage hero is transformed by GSAP and clips its
 * overflow, which would trap a position: fixed overlay inside it. Transform and opacity only;
 * still under reduced motion.
 */
const STAGES = [
  ["Reading your public pages", "Only this site. Nothing behind a login."],
  [
    "Finding products, prices and policies",
    "Taken from your pages, never invented.",
  ],
  ["Preparing its first answers", "So you can see it working straight away."],
] as const;

const TIPS = [
  "It answers only from your own pages. If they don’t say it, it says so and takes the shopper’s email.",
  "Every answer shows the page it came from, so shoppers can check it.",
  "Shoppers can write in their own language and get answers in it.",
  "You can teach it the right answer in one click from your inbox.",
  "It re-reads your site on a schedule, so prices and stock stay current.",
];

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
            i < settled || ch === "/"
              ? ch
              : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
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

/** Reveals a batch one item at a time, so found paths arrive like they are being read. */
function useStagger(count: number, reduced: boolean, every = 220) {
  const [revealed, setRevealed] = useState(0);
  useEffect(() => {
    if (reduced || count === 0) return;
    const id = window.setInterval(() => {
      setRevealed((n) => {
        if (n >= count) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, every);
    return () => window.clearInterval(id);
  }, [count, reduced, every]);
  return reduced ? count : Math.min(revealed, count);
}

/** Rolling digits: each column slides to its number. Hidden from screen readers. */
function Odometer({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const text = String(Math.max(0, Math.floor(value))).padStart(2, "0");
  const firstReal = text.search(/[1-9]/);
  return (
    <span className={`wl-odo ${className}`} aria-hidden="true">
      {text.split("").map((d, i) => (
        <span
          key={text.length - i}
          className={`wl-digit${firstReal === -1 || i < firstReal ? " is-lead" : ""}`}
        >
          <span
            className="wl-reel"
            // Ones roll first, then tens, then hundreds, like a real counter.
            style={{
              transform: `translateY(${-Number(d) * 10}%)`,
              transitionDelay: `${(text.length - 1 - i) * 0.06}s`,
            }}
          >
            {"0123456789".split("").map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

type Cover = {
  left: number;
  top: number;
  width: number;
  height: number;
  sx: number;
  sy: number;
};

export function OpeningCounter({
  host,
  titles,
  visible,
  live = EMPTY_PROGRESS,
  pagesDone,
  pagesTotal,
}: {
  host: string;
  titles: string[];
  visible: boolean;
  live?: LiveProgress;
  pagesDone?: number;
  pagesTotal?: number;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [started] = useState(() => Date.now());
  const [cover, setCover] = useState<Cover | null>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const finished = titles.length > 0;

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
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

  // Depth: layers drift a few pixels with a mouse pointer (flat, no tilt). Written straight to
  // CSS variables in a frame callback, so moving the mouse never re-renders React.
  useEffect(() => {
    if (!visible || reduced || !window.matchMedia("(pointer: fine)").matches)
      return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        rootRef.current?.style.setProperty("--px", x.toFixed(3));
        rootRef.current?.style.setProperty("--py", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [visible, reduced]);

  // The handover: after the hello has been seen, the browser card grows to fill the screen.
  useEffect(() => {
    if (!finished || reduced) return;
    const id = window.setTimeout(() => {
      const el = browserRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      setCover({
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        sx: window.innerWidth / r.width,
        sy: window.innerHeight / r.height,
      });
    }, 1000);
    return () => window.clearTimeout(id);
  }, [finished, reduced]);

  const seconds = Math.max(0, Math.floor((now - started) / 1000));
  const paths = live.paths;
  const pathCount = useStagger(paths.length, reduced);
  const visitIndex = paths.length
    ? Math.floor(seconds / 1.6) % paths.length
    : 0;
  const path = finished || !paths.length ? "/" : paths[visitIndex];
  const decoded = useDecoded(path, reduced);

  // Only ever shown after a click, so document exists; the guard keeps server renders safe.
  if (!visible || typeof document === "undefined") return null;

  // Real events decide the step and the line; without a stream, a gentle clock stands in.
  let stage: number;
  let progress: number;
  if (finished) {
    stage = STAGES.length;
    progress = 1;
  } else if (live.streaming) {
    stage = Math.min(STAGES.length - 1, stageOf(live.last));
    const base = progressOf(live.last);
    const since = Math.max(0, (now - live.lastAt) / 1000);
    progress = Math.min(0.96, base + (1 - Math.exp(-since / 12)) * 0.1);
  } else {
    stage = Math.min(STAGES.length - 1, Math.floor(seconds / 6));
    progress = Math.min(0.92, 0.06 + (1 - Math.exp(-seconds / 18)) * 0.84);
  }

  // Catalog pages come in parts ("Products (2)"); name each kind of page once.
  const shown = [
    ...new Set(
      titles.map((t) => t.replace(/\s*\(\d+\)$/, "").trim()).filter(Boolean),
    ),
  ].slice(0, 5);
  const readCount = pagesDone || shown.length;
  const tip = TIPS[Math.floor(seconds / 7) % TIPS.length];
  const site = host || "your site";
  const found = finished
    ? Math.max(pagesTotal || 0, pagesDone || 0, live.pages.length + live.links)
    : live.pages.length + live.links;
  const big = site.length <= 18;

  // The feed: what was read, then what was found, newest last.
  const feed: Array<{ key: string; tag: string; text: string }> = [];
  live.pages.forEach((t, i) =>
    feed.push({ key: `p${i}`, tag: "Read", text: t }),
  );
  if (live.products)
    feed.push({
      key: "products",
      tag: "Catalog",
      text: `${live.products} product${live.products === 1 ? "" : "s"} with prices`,
    });
  paths
    .slice(0, pathCount)
    .forEach((p, i) => feed.push({ key: `l${i}`, tag: "Found", text: p }));
  const recent = feed.slice(-6);

  // The ticker carries what was really read and found; before that, the address itself.
  const ticker = [...live.pages, ...paths].slice(0, 14);
  const tickerItems = ticker.length
    ? ticker
    : [site, "Public pages only", site, "Answers from your own pages"];

  const status = finished
    ? `Ready. ${readCount} ${readCount === 1 ? "page" : "pages"} read. Opening your Studio.`
    : `${STAGES[stage][0]}…`;

  return createPortal(
    <div
      ref={rootRef}
      className="wl"
      data-finished={finished || undefined}
      data-leaving={cover ? "" : undefined}
    >
      {/* Screen readers hear each step once, not the ticking seconds, counters or tips. */}
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
      {/* A paper curtain rises over the homepage first. */}
      <span className="wl-curtain" aria-hidden="true" />
      <div className="wl-giant" aria-hidden="true">
        <Odometer value={Math.round(progress * 100)} className="is-giant" />
        <span className="wl-giant-unit">%</span>
      </div>
      <div className="wl-ticker" aria-hidden="true">
        <div className="wl-ticker-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="wl-ticker-run">
              {tickerItems.map((item, i) => (
                <span key={`${copy}-${i}`}>
                  {item}
                  <i>/</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className="wl-card">
        <div className="wl-main">
          <p className="wl-kicker">
            {finished ? "Ready" : "Setting up your chatbot"}
          </p>
          <h2 className={`wl-host${big ? "" : " is-long"}`} aria-label={site}>
            <span className="wl-clip" aria-hidden="true">
              {site.split("").map((ch, i) => (
                <span
                  key={i}
                  className="wl-char"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  {ch}
                </span>
              ))}
            </span>
          </h2>

          <div className="wl-counts">
            <p>
              <Odometer value={found} />
              <span className="wl-count-label">Pages found</span>
            </p>
            <p className={live.products ? "" : "is-quiet"}>
              <Odometer value={live.products} />
              <span className="wl-count-label">Products</span>
            </p>
          </div>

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
              ? `${readCount} read now${found > readCount ? `, the rest of the ${found} in the background` : ""}. Opening your Studio.`
              : seconds >= 40
                ? `${seconds}s. Bigger sites take a little longer. Still reading.`
                : `${seconds}s. Usually under a minute.`}
          </p>
        </div>

        <div
          ref={browserRef}
          className={`wl-browser${finished ? " is-finished" : ""}`}
        >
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
                  Hi! Ask me anything about {site}. I answer only from its
                  pages.
                </p>
                <ul className="wl-titles" aria-label="Pages read">
                  {shown.map((t, i) => (
                    <li
                      key={`${i}-${t}`}
                      style={{ animationDelay: `${0.15 + i * 0.07}s` }}
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="wl-feed" aria-hidden="true">
                {recent.length ? (
                  recent.map((row, i) => (
                    <li
                      key={row.key}
                      className={i < recent.length - 3 ? "is-old" : undefined}
                    >
                      <span className="wl-tag">{row.tag}</span>
                      <span className="wl-text">
                        <span className="wl-rise">{row.text}</span>
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="is-waiting">
                    <span className="wl-pulse" />
                    <span className="wl-text">Opening {site}</span>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>

        {!finished ? (
          <p className="wl-tip" key={tip} aria-hidden="true">
            <span className="wl-rise">
              <b>While you wait:</b> {tip}
            </span>
          </p>
        ) : null}
      </div>

      {cover ? (
        <>
          <span
            className="wl-cover"
            aria-hidden="true"
            style={
              {
                left: cover.left,
                top: cover.top,
                width: cover.width,
                height: cover.height,
                "--tx": `${-cover.left}px`,
                "--ty": `${-cover.top}px`,
                "--sx": cover.sx,
                "--sy": cover.sy,
              } as React.CSSProperties
            }
          />
          <p className="wl-opening" aria-hidden="true">
            Opening your Studio
          </p>
        </>
      ) : null}
    </div>,
    document.body,
  );
}
