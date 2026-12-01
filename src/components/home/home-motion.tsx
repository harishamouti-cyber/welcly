"use client";

import { useEffect } from "react";
import gsap from "gsap";

/**
 * Editorial homepage choreography synced to GSAP's shared `gsap.ticker`.
 * Drives the adaptive transparent-to-alabaster header, top reading rail,
 * subtle atmospheric hero/closing image parallax, variable-font footer
 * modulation, clip-path gallery reveals, and quiet entrance animations.
 */
export function HomeMotion() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const header = document.querySelector<HTMLElement>(".h2 .site-header");
    const heroIntro = document.querySelector<HTMLElement>(".fd-stage");
    const heroImg = document.querySelector<HTMLElement>(".ph-hero-img");
    const closingSection = document.querySelector<HTMLElement>(".closing");
    const closingImg = document.querySelector<HTMLElement>(".closing-art-img");
    const rail = document.querySelector<HTMLElement>(".scroll-rail span");
    const footerWord = document.querySelector<HTMLElement>(".footer-word");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = window.matchMedia("(min-width: 901px)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let lastScrollY = -1;
    let lastVH = -1;

    const onTicker = () => {
      const sy = window.scrollY;
      const vh = window.innerHeight || 900;
      if (sy === lastScrollY && vh === lastVH) return;
      lastScrollY = sy;
      lastVH = vh;

      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      const pct = Math.min(1, Math.max(0, sy / max));

      if (rail) {
        rail.style.transform = `scaleX(${pct.toFixed(4)})`;
      }

      if (header && heroIntro) {
        const heroBottom = heroIntro.getBoundingClientRect().bottom;
        header.classList.toggle("is-solid", heroBottom <= 72);
      }

      if (!reduced && heroIntro && heroImg) {
        const rect = heroIntro.getBoundingClientRect();
        if (rect.bottom > 0) {
          const progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));
          const scale = 1.04 - progress * 0.04;
          const shiftY = progress * 44;
          heroImg.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        }
      }

      if (!reduced && closingSection && closingImg) {
        const rect = closingSection.getBoundingClientRect();
        if (rect.top < vh && rect.bottom > 0) {
          const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
          const shiftY = (progress - 0.5) * 40;
          closingImg.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(1.08)`;
        }
      }

      if (!reduced && footerWord) {
        const rect = footerWord.getBoundingClientRect();
        if (rect.top < vh && rect.bottom > 0) {
          const local = Math.min(1, Math.max(0, (vh - rect.top) / (vh * 0.85)));
          const wght = Math.round(540 + local * 180);
          const wdth = Math.round(104 + local * 18);
          footerWord.style.fontVariationSettings = `"wght" ${wght}, "wdth" ${wdth}`;
        }
      }
    };

    gsap.ticker.add(onTicker);
    onTicker();
    cleanups.push(() => {
      gsap.ticker.remove(onTicker);
      header?.classList.remove("is-solid");
      if (heroImg) heroImg.style.transform = "";
      if (closingImg) closingImg.style.transform = "";
      if (footerWord) footerWord.style.fontVariationSettings = "";
    });

    if (!reduced) {
      const observeOnce = (
        elements: Element[],
        onEnter: (el: HTMLElement) => void,
        rootMargin = "80px 0px 40px 0px",
      ) => {
        if (!elements.length || typeof IntersectionObserver === "undefined") return;
        const io = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              io.unobserve(entry.target);
              onEnter(entry.target as HTMLElement);
            }
          },
          { rootMargin, threshold: 0.01 },
        );
        elements.forEach((el) => io.observe(el));
        cleanups.push(() => io.disconnect());
      };

      observeOnce(
        Array.from(document.querySelectorAll(".band-head h2, .closing h2")),
        (el) => {
          gsap.fromTo(
            el,
            { opacity: 0.45, y: 14 },
            {
              opacity: 1,
              y: 0,
              duration: 0.5,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        },
      );

      observeOnce(Array.from(document.querySelectorAll(".band-head p, .band-note")), (el) => {
        gsap.fromTo(
          el,
          { opacity: 0.45, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: "expo.out",
            clearProps: "transform,opacity",
          },
        );
      });

      observeOnce(
        Array.from(document.querySelectorAll(".shots-frame, .ed-art-frame, .ed-canvas-frame")),
        (el) => {
          gsap.fromTo(
            el,
            { clipPath: "inset(6% 0% 0% 0% round 12px)", opacity: 0.55, y: 12 },
            {
              clipPath: "inset(0% 0% 0% 0% round 12px)",
              opacity: 1,
              y: 0,
              duration: 0.7,
              ease: "expo.out",
              clearProps: "clipPath,transform,opacity",
            },
          );
        },
      );

      observeOnce(
        Array.from(document.querySelectorAll(".plans, .ed-index-list, .faq-list")),
        (container) => {
          const children = Array.from(container.children);
          if (!children.length) return;
          gsap.fromTo(
            children,
            { opacity: 0.4, y: 14 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              stagger: 0.04,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        },
      );

      observeOnce(Array.from(document.querySelectorAll(".ba-row")), (row) => {
        const before = row.querySelector(".ba-before");
        const after = row.querySelector(".ba-after");
        if (before) {
          gsap.fromTo(
            before,
            { opacity: 0.4, x: -12 },
            { opacity: 1, x: 0, duration: 0.45, ease: "power3.out", clearProps: "transform,opacity" },
          );
        }
        if (after) {
          gsap.fromTo(
            after,
            { opacity: 0.4, x: 12 },
            {
              opacity: 1,
              x: 0,
              duration: 0.5,
              delay: 0.06,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        }
      });

      if (fine && desktop) {
        document.querySelectorAll<HTMLElement>(".btn-h").forEach((btn) => {
          const xTo = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3.out" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3.out" });
          const move = (e: PointerEvent) => {
            const r = btn.getBoundingClientRect();
            xTo((e.clientX - r.left - r.width / 2) * 0.14);
            yTo((e.clientY - r.top - r.height / 2) * 0.14);
          };
          const leave = () => {
            xTo(0);
            yTo(0);
          };
          btn.addEventListener("pointermove", move);
          btn.addEventListener("pointerleave", leave);
          cleanups.push(() => {
            btn.removeEventListener("pointermove", move);
            btn.removeEventListener("pointerleave", leave);
          });
        });
      }
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
