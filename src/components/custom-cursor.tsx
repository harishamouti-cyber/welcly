"use client";
import { useEffect, useRef } from "react";

/** Soft branded cursor with optional hover preview label. Off on touch / reduced motion. */
export function CustomCursor() {
  const dot = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;
    document.documentElement.classList.add("has-custom-cursor");
    const d = dot.current!;
    const l = label.current!;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };
    const tick = () => {
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      d.style.transform = `translate3d(${x}px,${y}px,0)`;
      raf = requestAnimationFrame(tick);
    };
    const onOver = (e: PointerEvent) => {
      const t = (e.target as Element).closest<HTMLElement>("[data-cursor]");
      if (t?.dataset.cursor) {
        d.classList.add("is-peek");
        l.textContent = t.dataset.cursor;
      }
    };
    const onOut = (e: PointerEvent) => {
      const t = (e.target as Element).closest<HTMLElement>("[data-cursor]");
      if (t) {
        d.classList.remove("is-peek");
        l.textContent = "";
      }
    };
    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.documentElement.classList.remove("has-custom-cursor");
    };
  }, []);

  return (
    <div className="welcly-cursor" ref={dot} aria-hidden="true">
      <span className="welcly-cursor-dot" />
      <span className="welcly-cursor-label" ref={label} />
    </div>
  );
}
