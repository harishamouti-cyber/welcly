"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import Lenis from "lenis";
import { usePathname, useRouter } from "next/navigation";
import { Mark } from "./brand";
gsap.registerPlugin(useGSAP, SplitText, ScrollTrigger, Flip);
export function MarketingMotion() {
  const pathname = usePathname(),
    router = useRouter();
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
              duration: 0.6,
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
                duration: 0.5,
                ease: "power4.inOut",
              },
              "-=0.15",
            );
            skip?.addEventListener("click", () => {
              lift.progress(1);
            });
          }
          if (!motion) return;
          const curtain = document.getElementById("page-curtain");
          let leaving = false;
          if (curtain && gsap.getProperty(curtain, "opacity") === 1)
            gsap.to(curtain, {
              yPercent: -100,
              duration: 0.35,
              ease: "power4.inOut",
              onComplete: () => {
                gsap.set(curtain, { autoAlpha: 0 });
                document.getElementById("main")?.focus({ preventScroll: true });
              },
            });
          const navigate = (e: MouseEvent) => {
            if (
              e.defaultPrevented ||
              e.button !== 0 ||
              e.metaKey ||
              e.ctrlKey ||
              e.altKey ||
              e.shiftKey
            )
              return;
            const link = (e.target as Element).closest<HTMLAnchorElement>(
              "a[href]",
            );
            if (
              !link ||
              link.target === "_blank" ||
              link.hasAttribute("download")
            )
              return;
            const url = new URL(link.href);
            if (
              url.origin !== location.origin ||
              url.pathname === location.pathname ||
              ![
                "/",
                "/how",
                "/pricing",
                "/example",
                "/privacy",
                "/terms",
              ].includes(url.pathname) ||
              !curtain
            )
              return;
            e.preventDefault();
            if (leaving) return;
            leaving = true;
            router.prefetch(url.pathname);
            gsap.fromTo(
              curtain,
              { yPercent: 100, autoAlpha: 1 },
              {
                yPercent: 0,
                duration: 0.35,
                ease: "power4.inOut",
                onComplete: () =>
                  router.push(url.pathname + url.search + url.hash),
              },
            );
          };
          document.addEventListener("click", navigate, true);
          const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
          const tick = (time: number) => lenis.raf(time * 1000);
          gsap.ticker.add(tick);
          lenis.on("scroll", ScrollTrigger.update);
          // F20 smart header: hide on scroll down, show on scroll up.
          const header = document.querySelector<HTMLElement>(".site-header");
          let lastScroll = 0;
          let headerHidden = false;
          const onHeaderScroll = () => {
            if (!header) return;
            const scroll = lenis.scroll;
            // Hairline fades in once scrolled past the top.
            if (scroll > 80) header.dataset.scrolled = "";
            else delete header.dataset.scrolled;
            // Never hide while the mobile menu overlay is open.
            const menuOpen = !!header.querySelector("nav[data-open]");
            const down = scroll > lastScroll;
            if (!menuOpen && down && scroll > 80 && !headerHidden) {
              headerHidden = true;
              gsap.to(header, {
                yPercent: -100,
                duration: 0.5,
                ease: "power3.out",
              });
            } else if ((!down || scroll <= 80 || menuOpen) && headerHidden) {
              headerHidden = false;
              gsap.to(header, { yPercent: 0, duration: 0.5, ease: "power3.out" });
            }
            lastScroll = scroll;
          };
          if (header) {
            gsap.set(header, { willChange: "transform" });
            lenis.on("scroll", onHeaderScroll);
          }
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
          // A rule that draws itself as its section scrolls in.
          gsap.utils.toArray<HTMLElement>("[data-draw]").forEach((el) =>
            gsap.fromTo(
              el,
              { scaleX: 0 },
              {
                scaleX: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: el,
                  start: "top 85%",
                  end: "top 35%",
                  scrub: true,
                },
              },
            ),
          );
          // Children of [data-stagger] arrive one after another.
          gsap.utils.toArray<HTMLElement>("[data-stagger]").forEach((el) =>
            gsap.from(el.children, {
              opacity: 0,
              y: 28,
              duration: 0.9,
              ease: "expo.out",
              stagger: 0.14,
              scrollTrigger: { trigger: el, start: "top 80%", once: true },
            }),
          );
          // Gentle fade-up for any section opted in with [data-reveal].
          gsap.utils
            .toArray<HTMLElement>("[data-reveal]")
            .forEach((el) =>
              gsap.from(el, {
                opacity: 0,
                y: 24,
                duration: 0.9,
                ease: "expo.out",
                scrollTrigger: { trigger: el, start: "top 85%", once: true },
              }),
            );
          const cleanups: (() => void)[] = [];
          // F16: magnetic on the main CTA only (the hero's Create button).
          if (fine)
            document
              .querySelectorAll<HTMLElement>(".hero .btn")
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
            document.removeEventListener("click", navigate, true);
            split?.revert();
            heading?.removeAttribute("aria-label");
            if (header) {
              gsap.set(header, { clearProps: "transform,willChange" });
              delete header.dataset.scrolled;
            }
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
          Opening the counter
        </p>
      </div>
    </>
  );
}
