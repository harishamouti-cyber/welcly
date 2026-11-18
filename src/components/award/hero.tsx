"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CreateMae } from "@/components/create-mae";
import type { HeroObjectHandle } from "./hero-object";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const HeroObject = dynamic(
  () => import("./hero-object").then((mod) => mod.HeroObject),
  { ssr: false },
);

/** CSS still of the same object for mobile, reduced motion and no-WebGL. */
function HeroStill() {
  return (
    <div className="aw-hero-still" aria-hidden="true">
      <span className="aw-still-page p1">/shipping</span>
      <span className="aw-still-page p2">/hours</span>
      <span className="aw-still-page p3">/book</span>
      <span className="aw-still-orb" />
      <span className="aw-still-counter" />
    </div>
  );
}

export function AwardHero() {
  const root = useRef<HTMLElement>(null);
  const object = useRef<HeroObjectHandle | null>(null);
  const [webgl, setWebgl] = useState(false);
  const onReady = useCallback((handle: HeroObjectHandle) => {
    object.current = handle;
  }, []);

  useEffect(() => {
    const media = window.matchMedia(
      "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
    );
    const canvas = document.createElement("canvas");
    const gl = !!canvas.getContext("webgl2");
    const apply = () => setWebgl(gl && media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-hero-sub]", {
          opacity: 0,
          y: 16,
          duration: 0.9,
          delay: 0.35,
          ease: "expo.out",
        });
        const st = ScrollTrigger.create({
          trigger: el,
          start: "top top",
          end: "bottom top",
          scrub: 0.8,
          onUpdate: (self) => object.current?.setScroll(self.progress),
        });
        gsap.to(".aw-hero-stage", {
          opacity: 0,
          ease: "none",
          scrollTrigger: { trigger: el, start: "60% top", end: "bottom top", scrub: true },
        });
        return () => st.kill();
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [webgl], revertOnUpdate: true },
  );

  return (
    <section className="aw-hero" ref={root} aria-labelledby="hero-title">
      <div className="aw-hero-stage">
        {webgl ? <HeroObject onReady={onReady} /> : <HeroStill />}
      </div>
      <div className="aw-hero-copy">
        <p className="aw-kicker">
          <span>No-code chatbot builder</span> for shops, salons, clinics and studios
        </p>
        <h1 id="hero-title" data-hero>
          Your shop,
          <br />
          <em>answering</em> while
          <br />
          you work.
        </h1>
        <div className="aw-hero-foot" data-hero-sub>
          <p>
            Paste your website. Welcly reads your public pages and builds Mae, a
            chatbot that answers only from them, takes a lead when she should
            not guess, and books the visit.
          </p>
          <div className="aw-hero-form">
            <CreateMae />
          </div>
        </div>
      </div>
      <p className="aw-hero-scroll" aria-hidden="true">
        Scroll to watch it work
      </p>
    </section>
  );
}
