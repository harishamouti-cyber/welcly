"use client";
// The reading room (WELCLY-READING-ROOM-SPEC.md): what the clerk is really
// reading while a shop is created. Purely presentational; CreateClerk owns
// the stream and the pacing queue. Motion is transform and opacity only.
import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Arrow } from "./brand";

export type RoomRow = {
  key: string;
  path: string;
  title: string;
  found: string | null;
  catalog?: number;
};
export type RoomDone = { slug: string; pages: number; skipped: number };

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Odometer({ value }: { value: number }) {
  const digits = String(value).split("").map(Number);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (reduced() || !box.current) return;
    box.current.querySelectorAll<HTMLElement>(".odo-col").forEach((col) => {
      const d = Number(col.dataset.d);
      // Hand the column from the CSS --d transform to GSAP once; new
      // columns then roll up from 0.
      if (!col.dataset.gsap) {
        gsap.set(col, { y: 0, yPercent: 0 });
        col.dataset.gsap = "1";
      }
      gsap.to(col, { yPercent: -10 * d, duration: 0.6, ease: "expo.out" });
    });
  }, [value]);
  return (
    <span className="odo" ref={box}>
      <span className="odo-vis" aria-hidden="true">
        {digits.map((d, i) => (
          <span className="odo-digit" key={digits.length - i}>
            <span
              className="odo-col"
              data-d={d}
              style={{ "--d": d } as React.CSSProperties}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function ReadingRoom({
  host,
  progress,
  rows,
  suggest,
  done,
  skipped,
  announce,
  fromRect,
  onCancel,
}: {
  host: string;
  progress: number;
  rows: RoomRow[];
  suggest: string | null;
  done: RoomDone | null;
  skipped: number;
  announce: string;
  fromRect: DOMRect | null;
  onCancel: () => void;
}) {
  const room = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const heading = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<string, number>());
  const suggestEl = useRef<HTMLParagraphElement>(null);
  const meet = useRef<HTMLAnchorElement>(null);
  const pages = rows.filter((r) => r.catalog === undefined).length;

  // Opening: the URL row becomes the browser bar (manual FLIP, transform only).
  useLayoutEffect(() => {
    if (reduced() || !bar.current || !body.current || !fromRect) return;
    const to = bar.current.getBoundingClientRect();
    gsap.fromTo(
      bar.current,
      {
        x: fromRect.left - to.left,
        y: fromRect.top - to.top,
        scaleX: fromRect.width / to.width,
        scaleY: fromRect.height / to.height,
        transformOrigin: "top left",
      },
      { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.6, ease: "power4.inOut" },
    );
    gsap.fromTo(
      body.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.6, delay: 0.15, ease: "power4.inOut" },
    );
  }, [fromRect]);

  // Hairline progress.
  useLayoutEffect(() => {
    if (!line.current) return;
    if (reduced()) gsap.set(line.current, { scaleX: progress });
    else
      gsap.to(line.current, { scaleX: progress, duration: 0.6, ease: "expo.out" });
  }, [progress]);

  // Heading lands with the first page.
  const started = rows.length > 0;
  useLayoutEffect(() => {
    if (!started || reduced() || !heading.current) return;
    gsap.fromTo(
      heading.current,
      { yPercent: 110 },
      { yPercent: 0, duration: 0.9, ease: "expo.out" },
    );
  }, [started]);

  // New rows drop in on top; the rows below slide to their new places.
  useLayoutEffect(() => {
    const ol = list.current;
    if (!ol) return;
    const motion = !reduced();
    const next = new Map<string, number>();
    ol.querySelectorAll<HTMLElement>("li[data-key]").forEach((li) => {
      const key = li.dataset.key!;
      const top = li.offsetTop;
      next.set(key, top);
      if (!motion) return;
      const old = tops.current.get(key);
      if (old === undefined) {
        gsap.fromTo(li, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "expo.out" });
        const chars = li.querySelectorAll(".rr-char");
        if (chars.length)
          gsap.fromTo(
            chars,
            { opacity: 0 },
            { opacity: 1, duration: 0.01, stagger: 0.012, delay: 0.15 },
          );
      } else if (old !== top) {
        gsap.fromTo(li, { y: old - top }, { y: 0, duration: 0.5, ease: "power4.inOut" });
      }
    });
    tops.current = next;
  }, [rows]);

  useLayoutEffect(() => {
    if (!suggest || reduced() || !suggestEl.current) return;
    gsap.fromTo(
      suggestEl.current,
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: "expo.out" },
    );
  }, [suggest]);

  useLayoutEffect(() => {
    if (!done || !meet.current) return;
    meet.current.focus({ preventScroll: true });
    if (!reduced())
      gsap.fromTo(
        meet.current,
        { scale: 0.96, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.5, ease: "expo.out" },
      );
  }, [done]);

  return (
    <div className="reading-room" ref={room}>
      <div className="rr-bar" ref={bar}>
        <span className="rr-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="rr-host">{host}</span>
        {!done && (
          <button type="button" className="rr-cancel" onClick={onCancel}>
            Cancel
          </button>
        )}
        <span className="rr-line" aria-hidden="true">
          <span ref={line} />
        </span>
      </div>
      <div className="rr-body" ref={body}>
        <div className="rr-head">
          <h2 className="rr-title">
            <span className="rr-mask">
              <span ref={heading}>
                {done
                  ? `Your clerk has read ${done.pages} ${done.pages === 1 ? "page" : "pages"}.`
                  : started
                    ? "Reading your shop."
                    : `Opening ${host}`}
              </span>
            </span>
          </h2>
          {started && (
            <p className="rr-count">
              <Odometer value={pages} />
              <span>{pages === 1 ? "page read" : "pages read"}</span>
            </p>
          )}
        </div>

        <ol className="rr-list" ref={list} aria-label="Pages read so far">
          {rows.map((row, i) => (
            <li key={row.key} data-key={row.key} className={i === 0 ? "is-new" : undefined}>
              <span className="rr-path">{row.path}</span>
              <span className="rr-page-title">
                {row.catalog !== undefined
                  ? `Products · ${row.catalog} ${row.catalog === 1 ? "item" : "items"}`
                  : row.title}
              </span>
              {i === 0 && row.found && (
                <q className="rr-found">
                  <span aria-hidden="true">
                    {[...row.found].map((c, j) => (
                      <span className="rr-char" key={j}>
                        {c}
                      </span>
                    ))}
                  </span>
                  <span className="sr-only">{row.found}</span>
                </q>
              )}
            </li>
          ))}
        </ol>

        {suggest && (
          <p className="rr-suggest" ref={suggestEl}>
            <span className="muted">Try asking:</span> “{suggest}”
          </p>
        )}
        {done && skipped > 0 && (
          <p className="rr-skipped muted">
            {skipped} {skipped === 1 ? "page didn’t" : "pages didn’t"} open. You can
            add them later.
          </p>
        )}
        {done && (
          <div className="rr-actions">
            <Link className="btn" href={`/dashboard/${done.slug}`} ref={meet}>
              Meet your clerk
              <Arrow />
            </Link>
          </div>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
