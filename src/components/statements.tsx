"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// F14: big statement screens with counters. Defaults show the final figures,
// so reduced motion (no JS) reads them straight.
const facts = [
  { to: 0, prefix: "", text: "invented prices or opening hours" },
  { to: 1, prefix: "", text: "line of code to open your counter" },
  { to: 24, prefix: "$", text: "a month, one simple plan" },
];

export function Statements() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const figures = gsap.utils.toArray<HTMLElement>(
          ".statement-figure",
          root.current,
        );
        figures.forEach((fig) => {
          const target = Number(fig.dataset.to);
          const prefix = fig.dataset.prefix ?? "";
          const n = { v: 0 };
          const trigger = {
            trigger: fig,
            start: "top 85%",
            once: true,
          } as const;
          gsap.set(fig, { textContent: `${prefix}0` });
          gsap.to(n, {
            v: target,
            duration: 1.1,
            ease: "expo.out",
            scrollTrigger: trigger,
            onUpdate: () => {
              fig.textContent = `${prefix}${Math.round(n.v)}`;
            },
          });
          gsap.from(fig.parentElement, {
            opacity: 0,
            y: 12,
            duration: 0.9,
            ease: "expo.out",
            scrollTrigger: trigger,
          });
        });
      });
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section className="statements wrap" ref={root} aria-label="Welcly in three numbers">
      {facts.map((f) => (
        <div className="statement" key={f.text}>
          <span
            className="statement-figure"
            data-to={f.to}
            data-prefix={f.prefix}
          >
            {f.prefix}
            {f.to}
          </span>
          <span className="statement-label">{f.text}</span>
        </div>
      ))}
    </section>
  );
}
