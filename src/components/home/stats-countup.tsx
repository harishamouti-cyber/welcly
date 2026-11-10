"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STATS = [
  { value: 24, suffix: "/mo", label: "One simple plan", placeholder: false },
  { value: 1000, suffix: "", label: "Messages / month included", placeholder: false },
  { value: 1, suffix: "", label: "Embed line to go live", placeholder: false },
  {
    value: 0,
    suffix: "",
    label: "Invented prices (ever)",
    placeholder: false,
  },
];

export function StatsCountup() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        el.querySelectorAll<HTMLElement>("[data-count]").forEach((node) => {
          const end = Number(node.dataset.count || 0);
          const obj = { n: 0 };
          gsap.to(obj, {
            n: end,
            duration: 1.4,
            ease: "power2.out",
            scrollTrigger: { trigger: node, start: "top 85%", once: true },
            onUpdate: () => {
              node.textContent = String(Math.round(obj.n));
            },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="stats-countup wrap" ref={root} aria-label="Welcly numbers">
      <ul>
        {STATS.map((s) => (
          <li key={s.label}>
            <p className="stats-value">
              <span data-count={s.value}>{s.value}</span>
              {s.suffix}
            </p>
            <p className="stats-label">
              {s.label}
              {s.placeholder ? " · placeholder" : ""}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
