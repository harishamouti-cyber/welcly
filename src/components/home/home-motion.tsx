"use client";

import { useEffect } from "react";
import gsap from "gsap";

/**
 * Editorial motion layer for the homepage.
 * Uses native IntersectionObserver + GPU GSAP tweens for one-shot reveals (so ScrollTrigger's
 * _triggers array is never spliced during ProductHero's pinned stage refresh), passive rAF
 * for the top reading rail and topic parallax, plus magnetic CTAs and cursor-reactive sheen.
 */
export function HomeMotion() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const header = document.querySelector<HTMLElement>(".h2 .site-header");
    const story = document.querySelector<HTMLElement>(".ph-story");
    const rail = document.querySelector<HTMLElement>(".scroll-rail span");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = window.matchMedia("(min-width: 901px)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    // 0. Passive rAF top scroll-progress rail, solid header toggle, and subtle topic drift.
    const topicRows = Array.from(document.querySelectorAll<HTMLElement>(".topics-row"));
    const anySection = document.querySelector<HTMLElement>(".any");
    let raf = 0;

    const onFrame = () => {
      raf = 0;
      if (rail) {
        const max = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        const pct = Math.min(1, Math.max(0, window.scrollY / max));
        rail.style.transform = `scaleX(${pct.toFixed(4)})`;
      }
      if (header && story) {
        header.classList.toggle("is-solid", story.getBoundingClientRect().top <= 24);
      }
      if (!reduced && anySection && topicRows.length) {
        const rect = anySection.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        if (rect.bottom > 0 && rect.top < vh) {
          const progress = Math.min(
            1,
            Math.max(0, (vh - rect.top) / (vh + rect.height)),
          );
          topicRows.forEach((row, i) => {
            const shift = i % 2 ? -10 + progress * 14 : 4 - progress * 14;
            row.style.transform = `translate3d(${shift.toFixed(2)}%, 0, 0)`;
          });
        }
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(onFrame);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onFrame();
    cleanups.push(() => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
      header?.classList.remove("is-solid");
    });

    if (!reduced) {
      // 1. One-shot editorial reveals via IntersectionObserver (zero ScrollTrigger conflict).
      const observeOnce = (
        elements: Element[],
        onEnter: (el: HTMLElement) => void,
        rootMargin = "0px 0px -8% 0px",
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
          { rootMargin, threshold: 0.05 },
        );
        elements.forEach((el) => io.observe(el));
        cleanups.push(() => io.disconnect());
      };

      observeOnce(
        Array.from(document.querySelectorAll(".band-head h2, .closing h2, .footer-word")),
        (el) => {
          gsap.fromTo(
            el,
            { opacity: 0.01, y: 22 },
            {
              opacity: 1,
              y: 0,
              duration: 0.75,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        },
      );

      observeOnce(
        Array.from(document.querySelectorAll(".band-head p, .band-note, .shots-frame")),
        (el) => {
          gsap.fromTo(
            el,
            { opacity: 0.01, y: 16 },
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        },
      );

      observeOnce(
        Array.from(document.querySelectorAll(".features, .plans, .langs, .handoff, .safe, .faq-list")),
        (container) => {
          const children = Array.from(container.children);
          if (!children.length) return;
          gsap.fromTo(
            children,
            { opacity: 0.01, y: 22 },
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              stagger: 0.06,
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
            { opacity: 0.01, x: -16 },
            { opacity: 1, x: 0, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" },
          );
        }
        if (after) {
          gsap.fromTo(
            after,
            { opacity: 0.01, x: 18 },
            {
              opacity: 1,
              x: 0,
              duration: 0.6,
              delay: 0.1,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        }
      });

      // 2. Tabular pricing count-up (SSR values always stay real; animates only on enter).
      observeOnce(Array.from(document.querySelectorAll("[data-count]")), (el) => {
        const end = Number(el.dataset.count || 0);
        if (!Number.isFinite(end) || end <= 0) return;
        const box = { v: 0 };
        gsap.to(box, {
          v: end,
          duration: 0.85,
          ease: "power3.out",
          onUpdate: () => {
            el.textContent = `$${Math.round(box.v)}`;
          },
          onComplete: () => {
            el.textContent = `$${end}`;
          },
        });
      });

      // 3. Desktop fine-pointer magnetic CTAs & cursor-reactive card sheen (--mx/--my).
      if (fine && desktop) {
        document.querySelectorAll<HTMLElement>(".btn-h").forEach((btn) => {
          const xTo = gsap.quickTo(btn, "x", { duration: 0.45, ease: "power3.out" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.45, ease: "power3.out" });
          const move = (e: PointerEvent) => {
            const r = btn.getBoundingClientRect();
            xTo((e.clientX - r.left - r.width / 2) * 0.18);
            yTo((e.clientY - r.top - r.height / 2) * 0.18);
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
          let cardRaf = 0;
          const move = (e: PointerEvent) => {
            const cx = e.clientX;
            const cy = e.clientY;
            if (cardRaf) return;
            cardRaf = window.requestAnimationFrame(() => {
              cardRaf = 0;
              const r = card.getBoundingClientRect();
              card.style.setProperty("--mx", `${Math.round(cx - r.left)}px`);
              card.style.setProperty("--my", `${Math.round(cy - r.top)}px`);
            });
          };
          card.addEventListener("pointermove", move);
          cleanups.push(() => {
            if (cardRaf) window.cancelAnimationFrame(cardRaf);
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
