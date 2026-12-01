"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { PAGES } from "./fold-hero";
import type { PaperScene } from "./paper-scene";

/** The closing band brings the hero's paper sculpture back, at rest. Desktop only. */
export function PaperBookend() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: PaperScene | null = null;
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
      const { createPaperScene } = await import("./paper-scene");
      if (disposed || scene) return;
      try {
        scene = createPaperScene(canvas!, PAGES, {
          mobile: false,
          framing: { x: 2.05, y: -0.05, s: 1.05 },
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
