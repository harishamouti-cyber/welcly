"use client";

import { useEffect } from "react";
import { LOGO } from "./brand";

const FRAMES = 24;
const STEP_MS = 40; // about 1s in total
const W_LENGTH = 96; // length of the W stroke in the 64 box
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const out = (t: number) => 1 - (1 - t) ** 3;
// easeOutBack: the dot overshoots a little and settles.
const pop = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/**
 * The favicon writes its name: the W draws itself in one stroke, then the blue dot pops in under
 * it like the tail of a speech bubble. Plays on load and each time the visitor comes back to the
 * tab. Off under reduced motion; never loops.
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
    const w = new Path2D(LOGO.w);
    let timer = 0;

    const restore = () =>
      links.forEach((l, i) => {
        l.type = original[i].type;
        l.href = original[i].href;
      });
    const draw = (frame: number) => {
      const t = frame / FRAMES;
      ctx.clearRect(0, 0, 64, 64);
      ctx.fillStyle = LOGO.ink;
      ctx.beginPath();
      ctx.roundRect(2, 2, 60, 60, 15);
      ctx.fill();
      // 1. The W draws itself (0 to 70%).
      const d = out(clamp(t / 0.7));
      if (d > 0) {
        ctx.save();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.setLineDash([W_LENGTH, W_LENGTH]);
        ctx.lineDashOffset = W_LENGTH * (1 - d);
        ctx.stroke(w);
        ctx.restore();
      }
      // 2. The blue dot pops in (60% to 100%).
      const k = pop(clamp((t - 0.6) / 0.4));
      if (k > 0) {
        ctx.fillStyle = LOGO.blue;
        ctx.beginPath();
        ctx.arc(LOGO.dot[0], LOGO.dot[1], LOGO.dot[2] * k, 0, Math.PI * 2);
        ctx.fill();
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
