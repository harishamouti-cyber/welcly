"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { Mark } from "./brand";
import { UiSounds } from "./ui-sounds";
import { EasterEgg } from "./easter-egg";
gsap.registerPlugin(useGSAP, SplitText, ScrollTrigger, Flip);
export function MarketingMotion() {
  const pathname = usePathname();
  const count = useRef<HTMLSpanElement>(null);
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
          const opening = document.getElementById("opening");
          let seen = false;
          try {
            seen = sessionStorage.getItem("welcly-opened") === "1";
          } catch {
            seen = false;
          }
          const finishOpening = () => {
            try {
              sessionStorage.setItem("welcly-opened", "1");
            } catch {
              /* Private mode can block storage. The overlay still closes. */
            }
            opening?.classList.add("is-gone");
            document.documentElement.classList.remove("is-opening");
          };
          if (!motion || !opening || seen) finishOpening();
          else {
            document.documentElement.classList.add("is-opening");
            const proxy = { n: 0 };
            const skip = opening.querySelector("button");
            const lift = gsap.timeline({ onComplete: finishOpening });
            lift.to(proxy, {
              n: 100,
              duration: 0.9,
              ease: "power2.out",
              onUpdate: () => {
                if (count.current)
                  count.current.textContent = String(
                    Math.round(proxy.n),
                  ).padStart(2, "0");
              },
            });
            lift.to(
              opening,
              {
                clipPath: "inset(0 0 100% 0)",
                duration: 0.7,
                ease: "power4.inOut",
              },
              "-=0.2",
            );
            skip?.addEventListener("click", () => {
              lift.progress(1);
            });
          }
          if (!motion) return;
          const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
          const tick = (time: number) => lenis.raf(time * 1000);
          gsap.ticker.add(tick);
          lenis.on("scroll", ScrollTrigger.update);
          const heading = document.querySelector("[data-hero]");
          let split: SplitText | undefined;
          if (heading) {
            const accessibleName = (heading as HTMLElement).innerText
              .replace(/\s+/g, " ")
              .trim();
            heading.setAttribute("aria-label", accessibleName);
            split = SplitText.create(heading, {
              type: "lines",
              mask: "lines",
              autoSplit: true,
              aria: "none",
              onSplit: (self) => {
                self.lines.forEach((line) =>
                  line.setAttribute("aria-hidden", "true"),
                );
                return gsap.from(self.lines, {
                  yPercent: 110,
                  duration: 1.1,
                  ease: "expo.out",
                  stagger: desktop ? 0.09 : 0.04,
                });
              },
            });
          }
          const form = document.querySelector("[data-hero-form]");
          if (form)
            gsap.from(form, {
              opacity: 0,
              y: 16,
              duration: 0.8,
              delay: 0.3,
              ease: "power3.out",
            });
          const demo = document.querySelector("[data-demo-frame]");
          if (demo)
            gsap.from(demo, {
              opacity: 0,
              y: 24,
              duration: 0.9,
              ease: "expo.out",
              scrollTrigger: { trigger: demo, start: "top 95%", once: true },
            });
          gsap.utils
            .toArray<HTMLElement>("[data-reveal]")
            .forEach((el, i) => {
              gsap.from(el, {
                opacity: 0,
                y: 28,
                duration: 0.85,
                ease: "power3.out",
                delay: Math.min(i * 0.02, 0.2),
                scrollTrigger: {
                  trigger: el,
                  start: "top 88%",
                  once: true,
                },
              });
            });
          gsap.utils.toArray<HTMLElement>(".steps-list > li").forEach((li) => {
            gsap.from(li, {
              opacity: 0,
              x: -16,
              duration: 0.7,
              ease: "power2.out",
              scrollTrigger: { trigger: li, start: "top 90%", once: true },
            });
          });
          const cleanups: (() => void)[] = [];
          if (fine)
            document
              .querySelectorAll<HTMLElement>(".hero .btn,.pricing-plan .btn")
              .forEach((button) => {
                const move = (e: PointerEvent) => {
                  const box = button.getBoundingClientRect();
                  gsap.to(button, {
                    x: (e.clientX - box.left - box.width / 2) * 0.35,
                    y: (e.clientY - box.top - box.height / 2) * 0.35,
                    duration: 0.6,
                    ease: "power3.out",
                  });
                };
                const leave = () =>
                  gsap.to(button, {
                    x: 0,
                    y: 0,
                    duration: 0.6,
                    ease: "power3.out",
                  });
                button.addEventListener("pointermove", move);
                button.addEventListener("pointerleave", leave);
                cleanups.push(() => {
                  button.removeEventListener("pointermove", move);
                  button.removeEventListener("pointerleave", leave);
                });
              });
          return () => {
            split?.revert();
            heading?.removeAttribute("aria-label");
            cleanups.forEach((fn) => fn());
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
      <div id="opening" aria-hidden="true">
        <button type="button">Skip</button>
        <div className="opening-mark">
          <Mark inverse />
        </div>
        <p>
          <span ref={count}>00</span>
          Reading the shop for Mae
        </p>
      </div>
      <UiSounds />
      <EasterEgg />
      <div className="paper-grain" aria-hidden="true" />
    </>
  );
}
