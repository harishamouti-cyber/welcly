"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Mark } from "@/components/brand";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** One big idea: the counter logo opens on scroll and Mae greets live. */
export function CounterOpen() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const doors = el.querySelectorAll(".counter-door");
      const greet = el.querySelector(".counter-greet");
      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          reduce: "(prefers-reduced-motion: reduce)",
        },
        (ctx) => {
          if (ctx.conditions?.reduce) {
            el.classList.add("is-open");
            return;
          }
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: el,
              start: "top 65%",
              end: "top 25%",
              scrub: 0.8,
            },
          });
          tl.to(doors[0], { xPercent: -105, ease: "none" }, 0);
          tl.to(doors[1], { xPercent: 105, ease: "none" }, 0);
          tl.fromTo(
            greet,
            { autoAlpha: 0, y: 24 },
            { autoAlpha: 1, y: 0, ease: "none" },
            0.35,
          );
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="counter-open wrap" ref={root} aria-label="Mae opens the counter">
      <div className="counter-stage">
        <div className="counter-door counter-door-l" aria-hidden="true">
          <Mark />
        </div>
        <div className="counter-door counter-door-r" aria-hidden="true">
          <Mark />
        </div>
        <div className="counter-greet">
          <p className="small muted">Mae</p>
          <p className="counter-greet-line">
            Hello — welcome in. What can I help you find?
          </p>
          <p className="small muted">Live from your pages. Never guessing.</p>
        </div>
      </div>
    </section>
  );
}
