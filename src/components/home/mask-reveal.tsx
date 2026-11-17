"use client";
import Image from "next/image";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function MaskReveal() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          el.querySelector(".mask-reveal-photo"),
          { clipPath: "inset(18% 28% 18% 28% round 12px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top 70%",
              end: "bottom 40%",
              scrub: true,
            },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="mask-reveal wrap" ref={root} data-reveal>
      <p className="small muted">Through the shop’s own words</p>
      <h2>
        The mark opens.
        <br />
        Mae steps forward.
      </h2>
      <div className="mask-reveal-frame">
        <div className="mask-reveal-photo">
          <Image
            src="/photos/counter.jpg"
            alt="Open shop floor seen through a counter-shaped reveal"
            fill
            sizes="100vw"
            className="mask-reveal-img"
          />
        </div>
        <div className="mask-reveal-caption">
          <span className="status-dot" /> Mae is ready on your site
        </div>
      </div>
    </section>
  );
}
