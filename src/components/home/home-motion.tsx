"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * Motion for everything below the counter scene. See docs/motion-spec.md.
 * Transforms and opacity only; nothing runs under prefers-reduced-motion.
 */
export function HomeMotion() {
  useGSAP(() => {
    const header = document.querySelector(".h2 .site-header");
    const room = document.querySelector(".ph-story");
    const headerST =
      header && room
        ? ScrollTrigger.create({
            trigger: room,
            start: "top -24px",
            onEnter: () => header.classList.add("is-solid"),
            onLeaveBack: () => header.classList.remove("is-solid"),
          })
        : null;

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

        // 1. Every section headline rises line by line behind a mask.
        gsap.utils.toArray<HTMLElement>(".band-head h2, .closing h2, .page-hero h1").forEach((el) => {
          el.setAttribute("aria-label", el.textContent?.replace(/\s+/g, " ").trim() || "");
          splits.push(
            SplitText.create(el, {
              type: "lines",
              mask: "lines",
              autoSplit: true,
              aria: "none",
              onSplit: (self) =>
                gsap.from(self.lines, {
                  yPercent: 110,
                  duration: 1.1,
                  stagger: 0.08,
                  ease: "expo.out",
                  scrollTrigger: { trigger: el, start: "top 85%", once: true },
                }),
            }),
          );
        });
        gsap.utils.toArray<HTMLElement>(".band-head p, .band-note").forEach((el) => {
          gsap.from(el, {
            opacity: 0,
            y: 20,
            duration: 0.9,
            ease: "expo.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
          });
        });

        // 2. Topic rows drift in opposite directions with the scroll.
        const rows = gsap.utils.toArray<HTMLElement>(".topics-row");
        rows.forEach((row, i) => {
          gsap.fromTo(
            row,
            { xPercent: i % 2 ? -18 : 6 },
            {
              xPercent: i % 2 ? 6 : -18,
              ease: "none",
              scrollTrigger: { trigger: ".any", start: "top bottom", end: "bottom top", scrub: 0.6 },
            },
          );
        });
        gsap.from(".topics-row span", {
          opacity: 0,
          scale: 0.85,
          y: 24,
          duration: 0.7,
          stagger: { each: 0.035, from: "random" },
          ease: "back.out(1.6)",
          scrollTrigger: { trigger: ".topics", start: "top 80%", once: true },
        });

        // 3. Features: a pinned horizontal gallery on desktop, a staggered rise on phones.
        const track = document.querySelector<HTMLElement>("[data-hscroll]");
        if (track && desktop) {
          const section = track.closest<HTMLElement>(".feat")!;
          const distance = () => Math.max(0, track.scrollWidth - section.clientWidth + 64);
          const slide = gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: () => `+=${distance()}`,
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
            },
          });
          gsap.utils.toArray<HTMLElement>(".feature", track).forEach((card) => {
            gsap.from(card, {
              opacity: 0.25,
              y: 60,
              rotate: 2,
              ease: "none",
              scrollTrigger: {
                trigger: card,
                containerAnimation: slide,
                start: "left 95%",
                end: "left 60%",
                scrub: true,
              },
            });
          });
        } else {
          ScrollTrigger.batch(".feature", {
            start: "top 88%",
            once: true,
            onEnter: (els) =>
              gsap.from(els, { opacity: 0, y: 40, duration: 0.9, stagger: 0.08, ease: "expo.out" }),
          });
        }

        // 3b. Before / with: each "before" slides back as its "with" answer slides in.
        gsap.utils.toArray<HTMLElement>(".ba-row").forEach((row) => {
          const before = row.querySelector(".ba-before");
          const after = row.querySelector(".ba-after");
          const tl = gsap.timeline({ scrollTrigger: { trigger: before, start: "top 85%", once: true } });
          tl.from(before, { opacity: 0, x: -24, duration: 0.6, ease: "power3.out" }).from(
            after,
            { opacity: 0, x: 32, scale: 0.98, duration: 0.8, ease: "expo.out" },
            "-=0.25",
          );
        });

        // 4. Answer path steps and the settings widget float in.
        gsap.from(".aw-pg-widget", {
          y: 60,
          ease: "none",
          scrollTrigger: { trigger: ".aw-pg", start: "top bottom", end: "center center", scrub: 0.6 },
        });

        // 5. Studio screenshot zooms up into place.
        gsap.from(".shots-frame", {
          scale: 0.86,
          y: 80,
          opacity: 0.4,
          ease: "none",
          scrollTrigger: { trigger: ".shots", start: "top bottom", end: "top 35%", scrub: 0.6 },
        });

        // 6. Languages: the conversation types itself in.
        gsap.from(".langs .aw-msg", {
          opacity: 0,
          y: 16,
          scale: 0.96,
          duration: 0.5,
          stagger: 0.32,
          ease: "power3.out",
          scrollTrigger: { trigger: ".langs", start: "top 75%", once: true },
        });

        // 7. Lists rise one by one.
        ["handoff", "safe", "steps", "platforms", "faq-list"].forEach((cls) => {
          const items = gsap.utils.toArray<HTMLElement>(`.${cls} > *`);
          if (!items.length) return;
          gsap.from(items, {
            opacity: 0,
            y: 28,
            duration: 0.8,
            stagger: 0.08,
            ease: "expo.out",
            scrollTrigger: { trigger: `.${cls}`, start: "top 82%", once: true },
          });
        });
        gsap.from(".dev pre, .aw-embed pre", {
          opacity: 0,
          y: 32,
          duration: 0.9,
          ease: "expo.out",
          scrollTrigger: { trigger: ".dev", start: "top 80%", once: true },
        });

        // 8. Pricing cards rise; prices count up.
        gsap.from(".plan", {
          opacity: 0,
          y: 60,
          duration: 1,
          stagger: 0.12,
          ease: "expo.out",
          scrollTrigger: { trigger: ".plans", start: "top 82%", once: true },
        });
        gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
          const end = Number(el.dataset.count || 0);
          const box = { v: 0 };
          gsap.to(box, {
            v: end,
            duration: 1.2,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
            onUpdate: () => {
              el.textContent = `$${Math.round(box.v)}`;
            },
          });
        });

        // 9. Closing line scales up with the scroll; footer wordmark letters rise.
        gsap.from(".closing h2", {
          scale: 0.92,
          ease: "none",
          scrollTrigger: { trigger: ".closing", start: "top bottom", end: "center center", scrub: 0.6 },
        });
        const word = document.querySelector<HTMLElement>(".footer-word");
        if (word) {
          const chars = SplitText.create(word, { type: "chars", aria: "none" });
          splits.push(chars);
          gsap.from(chars.chars, {
            yPercent: 100,
            opacity: 0,
            duration: 1,
            stagger: 0.05,
            ease: "expo.out",
            scrollTrigger: { trigger: word, start: "top 92%", once: true },
          });
        }

        // 10. Primary buttons lean toward the pointer (desktop mouse only).
        const off: (() => void)[] = [];
        if (fine && desktop)
          gsap.utils.toArray<HTMLElement>(".btn-h").forEach((btn) => {
            const xTo = gsap.quickTo(btn, "x", { duration: 0.5, ease: "power3.out" });
            const yTo = gsap.quickTo(btn, "y", { duration: 0.5, ease: "power3.out" });
            const move = (e: PointerEvent) => {
              const r = btn.getBoundingClientRect();
              xTo((e.clientX - r.left - r.width / 2) * 0.25);
              yTo((e.clientY - r.top - r.height / 2) * 0.25);
            };
            const leave = () => {
              xTo(0);
              yTo(0);
            };
            btn.addEventListener("pointermove", move);
            btn.addEventListener("pointerleave", leave);
            off.push(() => {
              btn.removeEventListener("pointermove", move);
              btn.removeEventListener("pointerleave", leave);
            });
          });

        return () => {
          splits.forEach((s) => s.revert());
          off.forEach((fn) => fn());
        };
      },
    );
    return () => {
      headerST?.kill();
      mm.revert();
    };
  });
  return null;
}
