"use client";
import { useRef, useState } from "react";

export function BeforeAfter() {
  const [pos, setPos] = useState(52);
  const dragging = useRef(false);
  const track = useRef<HTMLDivElement>(null);

  function move(clientX: number) {
    const el = track.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const next = ((clientX - box.left) / box.width) * 100;
    setPos(Math.min(92, Math.max(8, next)));
  }

  return (
    <section className="before-after wrap" aria-labelledby="ba-heading" data-reveal>
      <div className="before-after-copy">
        <p className="small muted">Without Mae · With Mae</p>
        <h2 id="ba-heading">
          Same shop.
          <br />
          A warmer welcome.
        </h2>
      </div>
      <div
        className="before-after-stage"
        ref={track}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          move(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging.current) move(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
      >
        <div className="ba-pane ba-before">
          <p className="ba-label">Without Mae</p>
          <ul>
            <li>Visitor digs through pages alone</li>
            <li>Hours buried in a footer</li>
            <li>Questions wait in an inbox</li>
          </ul>
        </div>
        <div className="ba-pane ba-after" style={{ width: `${100 - pos}%` }}>
          <p className="ba-label">With Mae</p>
          <ul>
            <li>Instant grounded answers</li>
            <li>Product cards with real prices</li>
            <li>Email when a person should reply</li>
          </ul>
        </div>
        <div className="ba-handle" style={{ left: `${pos}%` }}>
          <button
            type="button"
            aria-label="Compare before and after Mae"
            aria-valuemin={8}
            aria-valuemax={92}
            aria-valuenow={Math.round(pos)}
            role="slider"
          >
            ‹ ›
          </button>
        </div>
      </div>
    </section>
  );
}
