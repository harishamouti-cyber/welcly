"use client";

import { useEffect } from "react";
import { BELL } from "./brand";

const FRAMES = 22;
const STEP_MS = 40; // about 0.9s in total

/**
 * The favicon bell rings once: the button presses down, then the dome rocks and settles (a damped swing).
 * Plays on load and each time the visitor comes back to the tab. Off under reduced motion.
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
    const parts = {
      button: new Path2D(BELL.button),
      pin: new Path2D(BELL.pin),
      dome: new Path2D(BELL.dome),
      base: new Path2D(BELL.base),
    };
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
      ctx.fill(parts.base);
      // Press: the button dips 3px in the first 15% and springs back by 30%.
      const press = t < 0.15 ? t / 0.15 : t < 0.3 ? 1 - (t - 0.15) / 0.15 : 0;
      // Ring: a damped swing of the dome around the base, starting as the button comes up.
      const r = Math.max(0, (t - 0.15) / 0.85);
      const angle =
        r > 0 ? 0.2 * Math.exp(-4 * r) * Math.sin(r * Math.PI * 5) : 0;
      ctx.save();
      ctx.translate(32, 44);
      ctx.rotate(angle);
      ctx.translate(-32, -44);
      ctx.fill(parts.dome);
      ctx.translate(0, press * 3);
      ctx.fill(parts.pin);
      ctx.fill(parts.button);
      ctx.restore();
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
