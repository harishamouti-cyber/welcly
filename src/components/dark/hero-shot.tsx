"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * The real Studio, tilted back like a screen on a desk, flattening to face you as you scroll.
 * Desktop only; phones and reduced motion get it flat.
 */
export function HeroShot() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(
      "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
      () => {
        const frame = el.querySelector(".dk-shot-frame");
        gsap.fromTo(
          frame,
          { rotateX: 22, scale: 0.94, y: 0 },
          {
            rotateX: 0,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top 85%",
              end: "top 15%",
              scrub: 0.6,
            },
          },
        );
      },
    );
    return () => mm.revert();
  }, []);

  return (
    <div className="dk-shot" ref={root}>
      <div className="dk-shot-glow" aria-hidden="true" />
      <div className="dk-shot-frame">
        <Image
          src="/studio/dark-home.jpg"
          alt="Welcly Studio: a setup checklist for Northbank Coffee, with the live chatbot beside it."
          width={2160}
          height={1350}
          sizes="(max-width: 1240px) 100vw, 1200px"
          priority
        />
      </div>
    </div>
  );
}
