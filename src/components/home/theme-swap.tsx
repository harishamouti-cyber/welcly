"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CreateMae } from "@/components/create-mae";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function ThemeSwap() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 40%",
          onEnter: () => el.classList.add("is-dark"),
          onEnterBack: () => el.classList.add("is-dark"),
          onLeave: () => el.classList.remove("is-dark"),
          onLeaveBack: () => el.classList.remove("is-dark"),
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="theme-swap" ref={root} id="meet-mae">
      <div className="wrap theme-swap-inner">
        <p className="small">The lights dim. The counter stays open.</p>
        <h2>
          Put Mae
          <br />
          on your shop.
        </h2>
        <CreateMae compact />
      </div>
    </section>
  );
}
