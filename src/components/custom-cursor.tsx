"use client";

import { useEffect, useRef } from "react";

/**
 * A difference-blend ring that follows the pointer.
 * The native cursor stays visible until the ring has actually been
 * measured on screen. Touch, reduced motion, and any failed paint
 * leave the native cursor alone.
 */
export function CustomCursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = root.current;
    const ring = node?.querySelector<HTMLElement>(".welcly-cursor-ring");
    if (!node || !ring) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;

    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let armed = false;
    let inside = false;
    let raf = 0;

    const disarm = () => {
      armed = false;
      html.classList.remove("custom-cursor-live");
      node.classList.remove("is-live");
    };

    const canUse = () => fine.matches && !reduce.matches;

    const arm = () => {
      if (!canUse() || !inside) {
        disarm();
        return;
      }
      const box = ring.getBoundingClientRect();
      if (box.width < 8 || box.height < 8) {
        disarm();
        return;
      }
      if (
        box.right < 0 ||
        box.bottom < 0 ||
        box.left > window.innerWidth ||
        box.top > window.innerHeight
      ) {
        disarm();
        return;
      }
      armed = true;
      html.classList.add("custom-cursor-live");
      node.classList.add("is-live");
    };

    const paint = (instant: boolean) => {
      if (instant) {
        x = tx;
        y = ty;
      } else {
        x += (tx - x) * 0.35;
        y += (ty - y) * 0.35;
      }
      node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") {
        inside = false;
        disarm();
        return;
      }
      inside = true;
      tx = event.clientX;
      ty = event.clientY;
      if (!armed) {
        paint(true);
        arm();
      }
    };

    const onLeave = (event: PointerEvent) => {
      if (event.relatedTarget) return;
      inside = false;
      disarm();
    };

    const tick = () => {
      if (armed) paint(false);
      raf = requestAnimationFrame(tick);
    };

    const onMedia = () => {
      if (!canUse()) disarm();
    };

    fine.addEventListener("change", onMedia);
    reduce.addEventListener("change", onMedia);
    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", disarm);
    raf = requestAnimationFrame(tick);

    const watchdog = window.setInterval(() => {
      if (!armed) return;
      const box = ring.getBoundingClientRect();
      if (box.width < 8 || box.height < 8) disarm();
    }, 800);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(watchdog);
      fine.removeEventListener("change", onMedia);
      reduce.removeEventListener("change", onMedia);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", disarm);
      disarm();
    };
  }, []);

  return (
    <div className="welcly-cursor" ref={root} aria-hidden="true">
      <span className="welcly-cursor-ring" />
      <span className="welcly-cursor-dot" />
      <span className="welcly-cursor-label" />
    </div>
  );
}
