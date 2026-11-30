"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { EasterEgg } from "./easter-egg";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function MarketingMotion() {
  const pathname = usePathname();
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          reduce: "(prefers-reduced-motion: reduce)",
          desktop: "(min-width: 701px)",
          fine: "(hover: hover) and (pointer: fine)",
        },
        (context) => {
          const { motion, desktop, fine } = context.conditions!;
          document.documentElement.classList.remove("is-opening");
          if (!motion) return;

          const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
          const tick = (time: number) => lenis.raf(time * 1000);
          gsap.ticker.add(tick);
          lenis.on("scroll", ScrollTrigger.update);

          // Smart header on desktop only so mobile navigation never disappears unexpectedly.
          const header = document.querySelector<HTMLElement>(".site-header");
          const headerST =
            desktop && header
              ? ScrollTrigger.create({
                  start: 180,
                  end: "max",
                  onUpdate: (self) => {
                    const busy =
                      header.contains(document.activeElement) ||
                      Boolean(header.querySelector("nav[data-open]"));
                    header.classList.toggle("is-hidden", self.direction === 1 && !busy);
                  },
                  onLeaveBack: () => header.classList.remove("is-hidden"),
                })
              : null;

          // Subtle non-clipping hero entrance: never uses overflow-hidden line masks
          // that slice descenders or stall invisible across fonts/viewports.
          const heading = document.querySelector<HTMLElement>("[data-hero]");
          if (heading) {
            gsap.fromTo(
              heading,
              { opacity: 0.01, y: 12 },
              {
                opacity: 1,
                y: 0,
                duration: 0.5,
                ease: "power3.out",
                clearProps: "transform,opacity",
              },
            );
          }

          const form = document.querySelector<HTMLElement>("[data-hero-form]");
          if (form) {
            gsap.fromTo(
              form,
              { opacity: 0.01, y: 10 },
              {
                opacity: 1,
                y: 0,
                duration: 0.45,
                delay: 0.08,
                ease: "power3.out",
                clearProps: "transform,opacity",
              },
            );
          }

          // Subtle non-blocking lift for scroll sections: immediateRender false guarantees
          // content is always visible even during fast scrolling or deep anchor jumps.
          gsap.utils
            .toArray<HTMLElement>("[data-demo-frame], [data-reveal]")
            .forEach((el) => {
              gsap.fromTo(
                el,
                { y: 14 },
                {
                  y: 0,
                  duration: 0.55,
                  ease: "power3.out",
                  immediateRender: false,
                  clearProps: "transform",
                  scrollTrigger: {
                    trigger: el,
                    start: "top 92%",
                    once: true,
                  },
                },
              );
            });

          const cleanups: (() => void)[] = [];
          if (fine) {
            document
              .querySelectorAll<HTMLElement>(".hero .btn,.pricing-plan .btn")
              .forEach((button) => {
                const move = (e: PointerEvent) => {
                  const box = button.getBoundingClientRect();
                  gsap.to(button, {
                    x: (e.clientX - box.left - box.width / 2) * 0.25,
                    y: (e.clientY - box.top - box.height / 2) * 0.25,
                    duration: 0.5,
                    ease: "power3.out",
                  });
                };
                const leave = () =>
                  gsap.to(button, {
                    x: 0,
                    y: 0,
                    duration: 0.5,
                    ease: "power3.out",
                  });
                button.addEventListener("pointermove", move);
                button.addEventListener("pointerleave", leave);
                cleanups.push(() => {
                  button.removeEventListener("pointermove", move);
                  button.removeEventListener("pointerleave", leave);
                });
              });
          }

          return () => {
            cleanups.forEach((fn) => fn());
            headerST?.kill();
            header?.classList.remove("is-hidden");
            gsap.ticker.remove(tick);
            lenis.destroy();
          };
        },
      );
      return () => media.revert();
    },
    { dependencies: [pathname], revertOnUpdate: true },
  );
  return (
    <>
      <EasterEgg />
      <div className="paper-grain" aria-hidden="true" />
    </>
  );
}
