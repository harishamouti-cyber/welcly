"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { EasterEgg } from "./easter-egg";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, ScrambleTextPlugin);

export function MarketingMotion() {
  const pathname = usePathname();
  const cursorRef = useRef<HTMLDivElement>(null);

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

          // 1. One shared clock: Lenis driven by gsap.ticker + zero lag-smoothing spike.
          const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
          const tick = (time: number) => lenis.raf(time * 1000);
          gsap.ticker.add(tick);
          gsap.ticker.lagSmoothing(0);
          lenis.on("scroll", ScrollTrigger.update);

          // 2. Smart header on desktop only so mobile navigation stays reachable.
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

          // 3. Hero SplitText masked line reveal (descender-safe, runs after fonts settle).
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
                    line.parentElement.style.paddingBottom = "0.1em";
                    line.parentElement.style.marginBottom = "-0.1em";
                  }
                }
                gsap.fromTo(
                  lines,
                  { yPercent: 105 },
                  {
                    yPercent: 0,
                    duration: 0.9,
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

          // Standard non-split hero entrance for inner pages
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
                duration: 0.5,
                delay: 0.1,
                ease: "expo.out",
                clearProps: "transform,opacity",
              },
            );
          }

          // Subtle reveal for inner page sections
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

          // 4. Desktop-only additive cursor follower ring (keeps native cursor intact).
          const cursorEl = cursorRef.current;
          if (fine && desktop && cursorEl) {
            const xTo = gsap.quickTo(cursorEl, "x", { duration: 0.32, ease: "power3.out" });
            const yTo = gsap.quickTo(cursorEl, "y", { duration: 0.32, ease: "power3.out" });
            const interactiveSelector =
              ".btn-h, .btn, .header-login, .hero-3d-shell, .feature, .plan, .aw-seg button, .seg button";

            const onPointerMove = (e: PointerEvent) => {
              cursorEl.classList.add("is-live");
              xTo(e.clientX);
              yTo(e.clientY);
              const overInteractive = Boolean(
                (e.target as Element | null)?.closest(interactiveSelector),
              );
              cursorEl.classList.toggle("is-active", overInteractive);
            };
            const onLeaveDoc = () => {
              cursorEl.classList.remove("is-live", "is-active");
            };

            window.addEventListener("pointermove", onPointerMove, { passive: true });
            document.documentElement.addEventListener("pointerleave", onLeaveDoc);
            cleanups.push(() => {
              window.removeEventListener("pointermove", onPointerMove);
              document.documentElement.removeEventListener("pointerleave", onLeaveDoc);
              cursorEl.classList.remove("is-live", "is-active");
            });
          }

          if (fine) {
            document
              .querySelectorAll<HTMLElement>(".hero .btn,.pricing-plan .btn")
              .forEach((button) => {
                const move = (e: PointerEvent) => {
                  const box = button.getBoundingClientRect();
                  gsap.to(button, {
                    x: (e.clientX - box.left - box.width / 2) * 0.2,
                    y: (e.clientY - box.top - box.height / 2) * 0.2,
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
            headerST?.kill();
            header?.classList.remove("is-hidden");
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
      <div ref={cursorRef} className="welcly-cursor" aria-hidden="true">
        <span className="welcly-cursor-ring" />
      </div>
    </>
  );
}
