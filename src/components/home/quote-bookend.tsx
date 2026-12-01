"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import type { QuoteScene } from "./quote-scene";

/** The closing band brings the hero's quote marks back, at rest. Desktop only. */
export function QuoteBookend() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: QuoteScene | null = null;
    let disposed = false;
    let stop = () => {};
    const desktop = window.matchMedia("(min-width: 900px)").matches;
    if (!desktop) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Build the scene only when the band comes near, and render only while it is on screen.
    let visible = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !scene && !disposed) start();
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(canvas);

    async function start() {
      const { createQuoteScene } = await import("./quote-scene");
      if (disposed || scene) return;
      try {
        scene = createQuoteScene(canvas!, {
          mobile: false,
          framing: { x: 2.1, y: 0, s: 0.75 },
        });
      } catch {
        canvas!.hidden = true;
        return;
      }
      const s = scene;
      canvas!.classList.add("is-ready");
      const ro = new ResizeObserver(() => {
        s.resize();
        if (reduce) s.render(0, 0);
      });
      ro.observe(canvas!);
      if (reduce) {
        s.render(0, 0);
        stop = () => ro.disconnect();
        return;
      }
      const tick = (time: number) => {
        if (visible) s.render(time, 0);
      };
      gsap.ticker.add(tick);
      stop = () => {
        gsap.ticker.remove(tick);
        ro.disconnect();
      };
    }

    return () => {
      disposed = true;
      io.disconnect();
      stop();
      scene?.dispose();
    };
  }, []);

  return <canvas ref={ref} className="closing-paper" aria-hidden="true" />;
}
