"use client";

import { useEffect } from "react";
import { LOGO } from "./brand";

const FRAMES = 24;
const STEP_MS = 40; // about 1s in total
const clamp = (v: number) => Math.min(1, Math.max(0, v));
// easeOutBack: the bubble overshoots a little and settles.
const pop = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const out = (t: number) => 1 - (1 - t) ** 3;

/**
 * The favicon says hello: the page-bubble pops up from its tail, the corner folds down,
 * then its two lines of text write themselves. Plays on load and each time the visitor comes
 * back to the tab. Off under reduced motion; never loops.
 * Chrome cannot animate SVG favicons, so frames are drawn on a canvas and swapped in, then the SVG is restored.
 */
export function FaviconMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Browsers pick different icon links, so every one of them shows the frames.
    const links = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'),
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!links.length || !ctx) return;
    const original = links.map((l) => ({ href: l.href, type: l.type }));
    const bubble = new Path2D(LOGO.bubble);
    const fold = new Path2D(LOGO.fold);
    let timer = 0;

    const restore = () =>
      links.forEach((l, i) => {
        l.type = original[i].type;
        l.href = original[i].href;
      });
    const draw = (frame: number) => {
      const t = frame / FRAMES;
      ctx.clearRect(0, 0, 64, 64);
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, "#2f8bff");
      g.addColorStop(1, "#0060df");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(2, 2, 60, 60, 15);
      ctx.fill();
      // 1. The bubble pops up from its tail (0 to 45%).
      const k = pop(clamp(t / 0.45));
      if (k > 0) {
        ctx.save();
        ctx.translate(20, 53);
        ctx.scale(k, k);
        ctx.translate(-20, -53);
        ctx.fillStyle = "#fff";
        ctx.fill(bubble);
        ctx.restore();
      }
      // 2. The corner folds down (35% to 60%).
      const f = out(clamp((t - 0.35) / 0.25));
      if (f > 0) {
        ctx.save();
        ctx.translate(37, 13);
        ctx.scale(1, f);
        ctx.translate(-37, -13);
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.fill(fold);
        ctx.restore();
      }
      // 3. Two lines of text write themselves (55% to 100%).
      ctx.fillStyle = "#0a6cf0";
      LOGO.lines.forEach(([x, y, w], i) => {
        const p = out(clamp((t - 0.55 - i * 0.18) / 0.27));
        if (p <= 0) return;
        ctx.beginPath();
        ctx.roundRect(x, y, Math.max(3.4, w * p), 3.4, 1.7);
        ctx.fill();
      });
      const url = canvas.toDataURL("image/png");
      links.forEach((l) => {
        l.type = "image/png";
        l.href = url;
      });
    };
    const play = () => {
      window.clearInterval(timer);
      let frame = 0;
      draw(frame);
      timer = window.setInterval(() => {
        frame += 1;
        draw(frame);
        if (frame >= FRAMES) {
          window.clearInterval(timer);
          restore();
        }
      }, STEP_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") play();
    };

    play();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      restore();
    };
  }, []);

  return null;
}
