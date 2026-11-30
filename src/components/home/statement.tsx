"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const TEXT =
  "It will not invent a price. It will not guess a shipping fee. It will never swap in a dummy photo or fake a stock badge. When your pages are silent, it says so, and asks for an email.";

/** The page's statement moment: words light up in reading order as you scroll. */
export function Statement() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".st-word",
          { opacity: 0.16 },
          {
            opacity: 1,
            ease: "none",
            stagger: 0.05,
          scrollTrigger: {
            trigger: root.current,
            start: "top 72%",
            end: "bottom 58%",
            scrub: true,
          },
        },
      );
    });
  },
  { scope: root },
);
  return (
    <section className="statement" ref={root} aria-labelledby="statement-title">
      <p className="statement-kicker" aria-hidden="true">
        The Grounding Guarantee
      </p>
      <h2 id="statement-title" className="sr-only">
        What it will not do
      </h2>
      <p className="statement-copy">
        {TEXT.split(" ").map((w, i) => (
          <span className="st-word" key={i}>
            {w}{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
