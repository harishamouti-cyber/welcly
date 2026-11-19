"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

type Stage = { label: string; hint: string };

const STAGES: Stage[] = [
  { label: "Reading pages", hint: "Public URLs only — nothing behind a login." },
  {
    label: "Finding products",
    hint: "Prices come from your catalog, never invented.",
  },
  { label: "Learning answers", hint: "Policies, hours, FAQs — chunked for Mae." },
  { label: "Mae is ready", hint: "Your chatbot is ready." },
];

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
  const root = useRef<HTMLDivElement>(null);
  const mark = useRef<SVGSVGElement>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      setStageIndex((n) => Math.min(n + 1, STAGES.length - 1));
      setTick((n) => n + 1);
    }, 1100);
    return () => window.clearInterval(id);
  }, [visible]);

  useGSAP(
    () => {
      if (!visible || !mark.current) return;
      const paths = mark.current.querySelectorAll("path");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches;
      paths.forEach((path) => {
        const length = path.getTotalLength();
        gsap.set(path, {
          strokeDasharray: length,
          strokeDashoffset: reduce ? 0 : length,
        });
      });
      if (reduce) return;
      gsap.to(paths, {
        strokeDashoffset: 0,
        duration: 1.2,
        ease: "power2.out",
        stagger: 0.14,
      });
      gsap.fromTo(
        root.current,
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.4, ease: "power2.out" },
      );
    },
    { dependencies: [visible], scope: root },
  );

  if (!visible) return null;

  const stage = STAGES[stageIndex];
  const shownTitles = titles.slice(0, 6);
  const total = pagesTotal || Math.max(pagesDone, 1);
  const pct = Math.min(100, Math.round((pagesDone / total) * 100));

  return (
    <div className="mae-loader-scene" role="status" aria-live="polite">
      <div className="mae-loader-card" ref={root}>
        <div className="opening-counter-mark">
          <svg
            ref={mark}
            viewBox="0 0 512 512"
            width="56"
            height="56"
            aria-hidden="true"
          >
            <path
              d="M80 112H384V224M384 304V400H80V112"
              fill="none"
              stroke="currentColor"
              strokeWidth="40"
              strokeLinejoin="round"
              strokeLinecap="square"
            />
            <path
              d="M156 324H300"
              fill="none"
              stroke="currentColor"
              strokeWidth="32"
              strokeLinecap="square"
            />
          </svg>
        </div>
        <p className="opening-kicker">Welcly is setting Mae up</p>
        <h2 className="mae-loader-host" title={host || "your shop"}>
          {host || "your shop"}
        </h2>
        <ol className="opening-live-steps">
          {STAGES.map((s, i) => (
            <li
              key={s.label}
              className={`opening-live-step ${i <= stageIndex ? "is-on" : ""} ${i === stageIndex ? "is-current" : ""}`}
            >
              <span className="opening-live-n">0{i + 1}</span>
              <span>
                <strong>{s.label}</strong>
                <em>{s.hint}</em>
              </span>
            </li>
          ))}
        </ol>
        <p className="opening-stage">{stage.label}</p>
        <div className="opening-meter" aria-hidden="true">
          <span style={{ width: `${Math.max(pct, 10 + tick * 5)}%` }} />
        </div>
        <dl className="opening-stats">
          <div>
            <dt>Pages found</dt>
            <dd>
              {pagesDone || "…"}
              {pagesTotal ? ` / ${pagesTotal}` : ""}
            </dd>
          </div>
          <div>
            <dt>Reading</dt>
            <dd>{shownTitles[0] || "Homepage"}</dd>
          </div>
        </dl>
        {shownTitles.length > 0 && (
          <ul className="opening-titles">
            {shownTitles.map((title, i) => (
              <li key={`${i}-${title}`}>{title}</li>
            ))}
          </ul>
        )}
        <p className="small muted">Mae keeps reading. You can stay here.</p>
      </div>
      <aside className="mae-loader-preview" aria-hidden="true">
        <div className="mae-loader-preview-panel">
          <p className="small">Mae</p>
          <p className="mae-loader-preview-line">
            Hello — I’m learning {host || "your shop"} from its public pages.
          </p>
          <div className="mae-loader-preview-card">
            <span>From the catalog</span>
            <strong>Products appear as Mae finds them</strong>
          </div>
        </div>
      </aside>
    </div>
  );
}
