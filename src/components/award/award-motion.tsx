"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/** Section motion for the homepage below the hero. See docs/motion-spec.md. */
export function AwardMotion() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        desktop: "(min-width: 901px)",
        fine: "(hover: hover) and (pointer: fine)",
      },
      (ctx) => {
        const { motion, desktop, fine } = ctx.conditions!;
        if (!motion) return;

        const splits: SplitText[] = [];
        gsap.utils.toArray<HTMLElement>("[data-split]").forEach((el) => {
          el.setAttribute("aria-label", el.innerText.replace(/\s+/g, " ").trim());
          splits.push(
            SplitText.create(el, {
              type: "lines",
              mask: "lines",
              autoSplit: true,
              aria: "none",
              onSplit: (self) => {
                self.lines.forEach((l) => l.setAttribute("aria-hidden", "true"));
                return gsap.from(self.lines, {
                  yPercent: 110,
                  duration: 1,
                  stagger: 0.08,
                  ease: "expo.out",
                  scrollTrigger: { trigger: el, start: "top 85%", once: true },
                });
              },
            }),
          );
        });

        ScrollTrigger.batch("[data-rise]", {
          start: "top 88%",
          once: true,
          onEnter: (els) =>
            gsap.fromTo(
              els,
              { opacity: 0, y: 32 },
              { opacity: 1, y: 0, duration: 0.9, stagger: 0.06, ease: "expo.out", overwrite: true },
            ),
        });
        gsap.set("[data-rise]", { opacity: 0 });

        gsap.from(".aw-plan", {
          opacity: 0,
          y: 40,
          duration: 1,
          stagger: 0.1,
          ease: "expo.out",
          scrollTrigger: { trigger: ".aw-plans", start: "top 85%", once: true },
        });

        const track = document.querySelector(".aw-marquee-track");
        if (track)
          gsap.to(track, { xPercent: -50, duration: 40, ease: "none", repeat: -1 });

        const header = document.querySelector(".aw .site-header");
        const hero = document.querySelector(".aw-hero");
        if (header && hero)
          ScrollTrigger.create({
            trigger: hero,
            start: "bottom 72px",
            onEnter: () => header.classList.add("is-solid"),
            onLeaveBack: () => header.classList.remove("is-solid"),
          });

        const cleanups: (() => void)[] = [];
        if (fine && desktop)
          document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
            const move = (e: PointerEvent) => {
              const box = el.getBoundingClientRect();
              gsap.to(el, {
                x: (e.clientX - box.left - box.width / 2) * 0.3,
                y: (e.clientY - box.top - box.height / 2) * 0.3,
                duration: 0.5,
                ease: "power3.out",
              });
            };
            const leave = () => gsap.to(el, { x: 0, y: 0, duration: 0.5, ease: "power3.out" });
            el.addEventListener("pointermove", move);
            el.addEventListener("pointerleave", leave);
            cleanups.push(() => {
              el.removeEventListener("pointermove", move);
              el.removeEventListener("pointerleave", leave);
            });
          });

        return () => {
          splits.forEach((s) => s.revert());
          document.querySelectorAll("[data-split]").forEach((el) => el.removeAttribute("aria-label"));
          cleanups.forEach((fn) => fn());
        };
      },
    );
    return () => mm.revert();
  });
  return null;
}
