"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STEPS = [
  {
    n: "01",
    title: "Paste your site",
    copy: "Any public shop URL. Mae only reads what you already published.",
  },
  {
    n: "02",
    title: "Mae reads it",
    copy: "Pages, products, policies — chunked into a grounded index.",
  },
  {
    n: "03",
    title: "Go live",
    copy: "One embed or a public link. Visitors meet Mae at the counter.",
  },
];

export function HorizontalSteps() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const track = el.querySelector<HTMLElement>(".h-steps-track");
      if (!track) return;
      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
          reduce: "(prefers-reduced-motion: reduce), (max-width: 900px)",
        },
        (ctx) => {
          if (!ctx.conditions?.desktop) return;
          const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
          gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top top",
              end: () => `+=${distance() + window.innerHeight * 0.4}`,
              pin: true,
              scrub: 0.6,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="h-steps" ref={root} aria-labelledby="h-steps-heading">
      <div className="h-steps-intro wrap">
        <p className="small muted">Three quiet moves</p>
        <h2 id="h-steps-heading">From URL to open counter.</h2>
      </div>
      <div className="h-steps-track">
        {STEPS.map((step) => (
          <article key={step.n} className="h-step">
            <span className="h-step-n">{step.n}</span>
            <h3>{step.title}</h3>
            <p>{step.copy}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
