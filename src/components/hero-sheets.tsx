"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
gsap.registerPlugin(useGSAP);

const sheets = [
  { title: "Shipping", line: "We ship across the UK and to Canada." },
  { title: "FAQ", line: "Our stoneware mugs are dishwasher safe." },
  { title: "Returns", line: "Items can be returned within 30 days." },
];

export function HeroSheets() {
  const root = useRef<HTMLDivElement>(null);
  const rx = useRef(0);
  const ry = useRef(0);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        "(min-width: 901px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
        () => {
          const el = root.current!;
          const move = (e: PointerEvent) => {
            const box = el.getBoundingClientRect();
            const cx = box.left + box.width / 2;
            const cy = box.top + box.height / 2;
            rx.current = -((e.clientY - cy) / box.height) * 8;
            ry.current = ((e.clientX - cx) / box.width) * 8;
          };
          const leave = () => {
            rx.current = 0;
            ry.current = 0;
          };
          el.addEventListener("pointermove", move);
          el.addEventListener("pointerleave", leave);
          const cards = gsap.utils.toArray<HTMLElement>(".hero-sheet", el);
          const tilt = cards.map((card) => ({
            x: gsap.quickTo(card, "rotateX", { duration: 0.6, ease: "power3.out" }),
            y: gsap.quickTo(card, "rotateY", { duration: 0.6, ease: "power3.out" }),
          }));
          const tick = () =>
            tilt.forEach((t, i) => {
              const depth = 1 + i * 0.3;
              t.x(rx.current * depth);
              t.y(ry.current * depth);
            });
          gsap.ticker.add(tick);
          return () => {
            gsap.ticker.remove(tick);
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerleave", leave);
          };
        },
      );
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <div className="hero-sheets" ref={root} aria-hidden="true">
      {sheets.map((s, i) => (
        <article
          className="hero-sheet"
          key={s.title}
          style={{ "--i": i } as React.CSSProperties}
        >
          <p className="hero-sheet-url">your-shop.com</p>
          <h3>{s.title}</h3>
          <p>{s.line}</p>
        </article>
      ))}
    </div>
  );
}
