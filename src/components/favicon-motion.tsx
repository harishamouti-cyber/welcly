"use client";

import { useEffect } from "react";
import { QUOTE_COMMA } from "./brand";

const FRAMES = 18;
const STEP_MS = 40; // about 0.7s in total
// easeOutBack: the comma overshoots a little and settles, like a spoken word.
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);

/**
 * The favicon says its word: the two brass commas of the closing quote pop in one after the other.
 * Plays once on load and once each time the visitor comes back to the tab. Off under reduced motion.
 * Chrome cannot animate SVG favicons, so frames are drawn on a canvas and swapped in, then the SVG is restored.
 */
export function FaviconMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Browsers pick different icon links, so every one of them shows the frames.
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!links.length || !ctx) return;
    const original = links.map((l) => ({ href: l.href, type: l.type }));
    const comma = new Path2D(QUOTE_COMMA);
    let timer = 0;

    const restore = () =>
      links.forEach((l, i) => {
        l.type = original[i].type;
        l.href = original[i].href;
      });
    const draw = (frame: number) => {
      const t = frame / FRAMES;
      ctx.clearRect(0, 0, 64, 64);
      ctx.fillStyle = "#2438A8";
      ctx.beginPath();
      ctx.roundRect(4, 4, 56, 56, 17);
      ctx.fill();
      ctx.fillStyle = "#D9A83B";
      for (const [x, delay] of [
        [22.5, 0],
        [40.5, 0.22],
      ]) {
        const k = pop(Math.min(1, Math.max(0, (t - delay) / 0.6)));
        if (k <= 0) continue;
        ctx.save();
        ctx.translate(x, 26);
        ctx.scale(15 * k, 15 * k);
        ctx.fill(comma);
        ctx.restore();
      }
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
