"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";

gsap.registerPlugin(ScrambleTextPlugin);

/**
 * Homepage choreography layer synced to GSAP's shared `gsap.ticker`.
 * Handles the top scroll rail, solid header toggle, topic row drift, kinetic
 * variable-font footer width/weight modulation, IntersectionObserver reveals,
 * ScrambleText metric decoding, clip-path Studio reveals, and magnetic CTAs.
 */
export function HomeMotion() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const header = document.querySelector<HTMLElement>(".h2 .site-header");
    const story = document.querySelector<HTMLElement>(".ph-story");
    const rail = document.querySelector<HTMLElement>(".scroll-rail span");
    const footerWord = document.querySelector<HTMLElement>(".footer-word");
    const topicRows = Array.from(document.querySelectorAll<HTMLElement>(".topics-row"));
    const anySection = document.querySelector<HTMLElement>(".any");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = window.matchMedia("(min-width: 901px)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    // 0. Shared gsap.ticker scroll-coupled updates (zero competing rAF loops).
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
      if (header && story) {
        header.classList.toggle("is-solid", story.getBoundingClientRect().top <= 24);
      }
      if (!reduced && anySection && topicRows.length) {
        const rect = anySection.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < vh) {
          const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
          topicRows.forEach((row, i) => {
            const shift = i % 2 ? -8 + progress * 12 : 4 - progress * 12;
            row.style.transform = `translate3d(${shift.toFixed(2)}%, 0, 0)`;
          });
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
      if (footerWord) footerWord.style.fontVariationSettings = "";
    });

    if (!reduced) {
      // 1. One-shot editorial reveals via IntersectionObserver (zero ScrollTrigger conflict).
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
              duration: 0.45,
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

      // Clip-path wipe reveal for Studio frame
      observeOnce(Array.from(document.querySelectorAll(".shots-frame")), (el) => {
        gsap.fromTo(
          el,
          { clipPath: "inset(6% 0% 0% 0% round 12px)", opacity: 0.5, y: 10 },
          {
            clipPath: "inset(0% 0% 0% 0% round 12px)",
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: "expo.out",
            clearProps: "clipPath,transform,opacity",
          },
        );
      });

      observeOnce(
        Array.from(document.querySelectorAll(".features, .plans, .langs, .handoff, .safe, .faq-list")),
        (container) => {
          const children = Array.from(container.children);
          if (!children.length) return;
          gsap.fromTo(
            children,
            { opacity: 0.35, y: 14 },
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
            { opacity: 0.01, x: -14 },
            { opacity: 1, x: 0, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" },
          );
        }
        if (after) {
          gsap.fromTo(
            after,
            { opacity: 0.01, x: 14 },
            {
              opacity: 1,
              x: 0,
              duration: 0.55,
              delay: 0.08,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        }
      });

      // 2. ScrambleText proof decode (desktop only, fast & deterministic) + pricing counters
      if (desktop) {
        observeOnce(Array.from(document.querySelectorAll("[data-scramble]")), (el) => {
          const final = el.dataset.scramble || el.textContent || "";
          if (!final) return;
          el.setAttribute("aria-label", final);
          gsap.to(el, {
            duration: 0.45,
            ease: "none",
            scrambleText: {
              text: final,
              chars: "0123456789%<s.",
              revealDelay: 0.05,
              speed: 0.65,
            },
          });
        });
      }

      observeOnce(Array.from(document.querySelectorAll("[data-count]")), (el) => {
        const end = Number(el.dataset.count || 0);
        if (!Number.isFinite(end) || end <= 0) return;
        const box = { v: 0 };
        gsap.to(box, {
          v: end,
          duration: 0.8,
          ease: "power3.out",
          onUpdate: () => {
            el.textContent = `$${Math.round(box.v)}`;
          },
          onComplete: () => {
            el.textContent = `$${end}`;
          },
        });
      });

      // 3. Desktop fine-pointer magnetic CTAs & pointer-reactive card sheen (--mx/--my).
      if (fine && desktop) {
        document.querySelectorAll<HTMLElement>(".btn-h").forEach((btn) => {
          const xTo = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3.out" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3.out" });
          const move = (e: PointerEvent) => {
            const r = btn.getBoundingClientRect();
            xTo((e.clientX - r.left - r.width / 2) * 0.16);
            yTo((e.clientY - r.top - r.height / 2) * 0.16);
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

        document.querySelectorAll<HTMLElement>(".feature, .plan").forEach((card) => {
          const move = (e: PointerEvent) => {
            const r = card.getBoundingClientRect();
            card.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`);
            card.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
          };
          card.addEventListener("pointermove", move);
          cleanups.push(() => {
            card.removeEventListener("pointermove", move);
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
