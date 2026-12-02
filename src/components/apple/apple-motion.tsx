"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

const EASE = "expo.out";

/**
 * Apple-style scroll choreography for the homepage. Transform and opacity only.
 * - Story: the phone pins while the conversation plays out step by step, captions change beside it.
 * - Manifesto: words light up in reading order while pinned.
 * - Tiles: each card has its own entrance (bubbles, counter + bar, rows + switches, languages).
 * - "I don't know." grows to fill the screen; the laptop opens up; headings and plans rise in.
 * Reduced motion: nothing runs; CSS shows every final state and nothing pins.
 */
export function AppleMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".ap");
    if (!root) return;
    const mm = gsap.matchMedia();

    mm.add(
      {
        desktop:
          "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        mobile:
          "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const { mobile } = ctx.conditions as Record<string, boolean>;
        root.classList.add("is-live");

        const q = <T extends Element = HTMLElement>(
          s: string,
          el: ParentNode = root,
        ) => Array.from(el.querySelectorAll<T & Element>(s)) as T[];

        // ---------- 0. Weighted smooth scroll on one shared clock ----------
        const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
        const tick = (time: number) => lenis.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
        lenis.on("scroll", ScrollTrigger.update);

        // ---------- 0b. Headlines rise line by line from a mask ----------
        const splits: SplitText[] = [];
        const riseLines = (el: HTMLElement, trigger: boolean, delay = 0) => {
          const split = SplitText.create(el, {
            type: "lines",
            mask: "lines",
            linesClass: "ap-line",
          });
          splits.push(split);
          gsap.set(el, { opacity: 1 });
          gsap.fromTo(
            split.lines,
            { yPercent: 110 },
            {
              yPercent: 0,
              duration: 1.1,
              stagger: 0.09,
              ease: EASE,
              delay,
              scrollTrigger: trigger
                ? { trigger: el, start: "top 88%", once: true }
                : undefined,
            },
          );
        };
        const startSplits = () => {
          const h1 = root.querySelector<HTMLElement>(".hx h1");
          if (h1) riseLines(h1, false, 0.1);
          q(".ap-sec-t").forEach((el) => riseLines(el, true));
        };
        if (document.fonts?.status === "loaded") startSplits();
        else void document.fonts.ready.then(startSplits);

        // ---------- 1. Story: the conversation plays on the phone ----------
        const story = root.querySelector(".ap-story");
        if (story) {
          const step = (n: number) => q(`.ap-story [data-step="${n}"]`);
          const caps = q(".ap-caps li");
          gsap.set(q(".ap-story [data-step]"), { opacity: 0, y: 14 });
          gsap.set(caps, { opacity: 0, y: 20 });

          const tl = gsap.timeline({
            defaults: { ease: "power3.out", duration: 0.5 },
            scrollTrigger: {
              trigger: story,
              start: mobile ? "top top" : "top top",
              end: mobile ? "+=220%" : "+=280%",
              pin: true,
              scrub: 0.6,
              anticipatePin: 1,
            },
          });
          const capIn = (i: number, at: number) => {
            tl.to(caps[i], { opacity: 1, y: 0 }, at);
            if (i > 0)
              tl.to(
                caps[i - 1],
                { opacity: mobile ? 0 : 0.28, y: mobile ? -20 : 0 },
                at,
              );
          };
          capIn(0, 0);
          tl.to(step(1), { opacity: 1, y: 0 }, 0.3);
          capIn(1, 1.2);
          tl.to(step(2), { opacity: 1, y: 0 }, 1.4);
          tl.to(step(2), { opacity: 0, duration: 0.25 }, 2.2);
          capIn(2, 2.3);
          tl.to(step(3), { opacity: 1, y: 0 }, 2.35);
          tl.to(step(4), { opacity: 1, y: 0 }, 2.75);
          tl.fromTo(
            step(4),
            { scale: 1 },
            { scale: 1.06, yoyo: true, repeat: 1, duration: 0.2 },
            3.1,
          );
          capIn(3, 3.6);
          tl.to(step(5), { opacity: 1, y: 0 }, 3.8);
          tl.to(step(6), { opacity: 1, y: 0 }, 4.3);
          tl.to(step(7), { opacity: 1, y: 0 }, 4.8);
          tl.to({}, { duration: 0.6 }); // hold the finished chat for a beat

          // The phone itself rises into place as the story arrives.
          gsap.fromTo(
            ".ap-hero-phone",
            { y: 80, scale: 0.94 },
            {
              y: 0,
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: story,
                start: "top bottom",
                end: "top top",
                scrub: 0.6,
              },
            },
          );
        }

        // ---------- 2. Manifesto: words darken as they are read; key phrases get highlighted ----------
        const words = q(".ap-words .w");
        if (words.length) {
          const read = gsap.timeline({
            defaults: { ease: "none", duration: 0.3 },
            scrollTrigger: {
              trigger: ".ap-read",
              start: "top top",
              end: mobile ? "+=110%" : "+=140%",
              pin: true,
              scrub: 0.5,
              anticipatePin: 1,
            },
          });
          words.forEach((w, i) => {
            read.fromTo(w, { opacity: 0.2 }, { opacity: 1 }, i * 0.1);
            const hl = w.querySelector(".w-hl");
            if (hl)
              read.fromTo(
                hl,
                { scaleX: 0 },
                { scaleX: 1, duration: 0.35 },
                i * 0.1 + 0.05,
              );
          });
        }

        // ---------- 2b. Header hides on the way down, returns on the way up ----------
        const header = document.querySelector<HTMLElement>(".ap .site-header");
        let lastHidden = false;
        lenis.on("scroll", (l: { scroll: number; direction: number }) => {
          const hide = l.direction > 0 && l.scroll > 240;
          if (hide !== lastHidden && header) {
            header.classList.toggle("is-tucked", hide);
            lastHidden = hide;
          }
        });

        // ---------- 3. Section headings and ledes rise in ----------
        q(".ap-lede").forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 32 },
            {
              opacity: 1,
              y: 0,
              duration: 1,
              ease: EASE,
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            },
          );
        });

        // ---------- 4. Tiles rise in; their live demos run themselves (live-tiles.tsx) ----------
        const tiles = q(".ap-tile");
        tiles.forEach((tile, i) => {
          const tl = gsap.timeline({
            scrollTrigger: { trigger: tile, start: "top 85%", once: true },
            delay: (i % 3) * 0.08,
          });
          tl.fromTo(
            tile,
            { opacity: 0, y: 48, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, duration: 1, ease: EASE },
          );
        });

        // ---------- 4c. Test results: bars grow to their real value, rows rise ----------
        const bars = q<HTMLElement>(".pf-bar i");
        if (bars.length) {
          bars.forEach((bar) => {
            const to = bar.style.transform;
            gsap.fromTo(
              bar,
              { transform: "scaleX(0)" },
              {
                transform: to,
                duration: 1.4,
                ease: "power3.out",
                scrollTrigger: {
                  trigger: ".pf-results",
                  start: "top 80%",
                  once: true,
                },
              },
            );
          });
          gsap.fromTo(
            ".pf-vs-col",
            { opacity: 0, y: 40 },
            {
              opacity: 1,
              y: 0,
              duration: 1,
              stagger: 0.15,
              ease: EASE,
              scrollTrigger: {
                trigger: ".pf-vs-grid",
                start: "top 85%",
                once: true,
              },
            },
          );
        }

        // ---------- 5. "I don't know." grows to fill the screen ----------
        gsap.fromTo(
          ".ap-idk-bubble",
          { scale: 0.42, opacity: 0.3 },
          {
            scale: 1,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: ".ap-idk",
              start: "top top",
              end: "+=70%",
              pin: true,
              scrub: 0.5,
              anticipatePin: 1,
            },
          },
        );
        gsap.fromTo(
          ".ap-idk-sub",
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            ease: "none",
            scrollTrigger: {
              trigger: ".ap-idk",
              start: "top -40%",
              end: "top -70%",
              scrub: 0.5,
            },
          },
        );

        // ---------- 6. Laptop opens up ----------
        gsap.fromTo(
          ".ap-laptop",
          { scale: 0.8, yPercent: 8, rotateX: 14 },
          {
            scale: 1,
            yPercent: 0,
            rotateX: 0,
            ease: "none",
            scrollTrigger: {
              trigger: ".ap-studio",
              start: "top 80%",
              end: "top 5%",
              scrub: 0.6,
            },
          },
        );

        // ---------- 7. Plans rise in one after another ----------
        gsap.fromTo(
          ".ap-plans > li",
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            stagger: 0.1,
            ease: EASE,
            scrollTrigger: {
              trigger: ".ap-plans",
              start: "top 85%",
              once: true,
            },
          },
        );

        return () => {
          root.classList.remove("is-live");
          gsap.ticker.remove(tick);
          lenis.destroy();
          splits.forEach((sp) => sp.revert());
        };
      },
    );
    return () => mm.revert();
  }, []);
  return null;
}
