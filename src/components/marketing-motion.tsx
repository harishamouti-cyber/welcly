"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { EasterEgg } from "./easter-egg";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * Global smooth-scroll & editorial entrance layer.
 * Uses the native browser cursor everywhere (never a custom cursor ring or dot).
 */
export function MarketingMotion() {
  const pathname = usePathname();

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          desktop: "(min-width: 701px)",
          fine: "(hover: hover) and (pointer: fine)",
        },
        (context) => {
          const { motion, fine } = context.conditions!;
          document.documentElement.classList.remove("is-opening");
          if (!motion) return;

          // Single shared animation clock: Lenis on gsap.ticker with zero lag spike.
          const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
          const tick = (time: number) => lenis.raf(time * 1000);
          gsap.ticker.add(tick);
          gsap.ticker.lagSmoothing(0);
          lenis.on("scroll", ScrollTrigger.update);

          // Descender-safe SplitText masked line reveal on hero headings.
          let disposed = false;
          const splits: Array<{ revert: () => void }> = [];
          const splitTargets = Array.from(
            document.querySelectorAll<HTMLElement>("[data-split]"),
          );
          if (splitTargets.length) {
            const runSplit = () => {
              if (disposed) return;
              for (const el of splitTargets) {
                const split = SplitText.create(el, { type: "lines", mask: "lines" });
                splits.push(split);
                const lines = split.lines as HTMLElement[];
                for (const line of lines) {
                  if (line.parentElement) {
                    line.parentElement.style.paddingBottom = "0.14em";
                    line.parentElement.style.marginBottom = "-0.14em";
                  }
                }
                gsap.fromTo(
                  lines,
                  { yPercent: 105 },
                  {
                    yPercent: 0,
                    duration: 0.95,
                    stagger: 0.08,
                    ease: "expo.out",
                    clearProps: "transform",
                  },
                );
              }
            };
            if (document.fonts?.ready) {
              void document.fonts.ready.then(runSplit);
            } else {
              runSplit();
            }
          }

          // Clean entrance for non-split inner-page headings.
          const fallbackHero = document.querySelector<HTMLElement>(
            "[data-hero]:not([data-split])",
          );
          if (fallbackHero) {
            gsap.fromTo(
              fallbackHero,
              { opacity: 0.01, y: 14 },
              {
                opacity: 1,
                y: 0,
                duration: 0.55,
                ease: "expo.out",
                clearProps: "transform,opacity",
              },
            );
          }

          const form = document.querySelector<HTMLElement>("[data-hero-form]");
          if (form) {
            gsap.fromTo(
              form,
              { opacity: 0.01, y: 12 },
              {
                opacity: 1,
                y: 0,
                duration: 0.55,
                delay: 0.12,
                ease: "expo.out",
                clearProps: "transform,opacity",
              },
            );
          }

          gsap.utils
            .toArray<HTMLElement>("[data-demo-frame], [data-reveal]")
            .forEach((el) => {
              gsap.fromTo(
                el,
                { y: 14 },
                {
                  y: 0,
                  duration: 0.6,
                  ease: "expo.out",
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
                    x: (e.clientX - box.left - box.width / 2) * 0.18,
                    y: (e.clientY - box.top - box.height / 2) * 0.18,
                    duration: 0.45,
                    ease: "power3.out",
                  });
                };
                const leave = () =>
                  gsap.to(button, {
                    x: 0,
                    y: 0,
                    duration: 0.45,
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
            disposed = true;
            splits.forEach((s) => s.revert());
            cleanups.forEach((fn) => fn());
            gsap.ticker.remove(tick);
            lenis.destroy();
          };
        },
      );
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
