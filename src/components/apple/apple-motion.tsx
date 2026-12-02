"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const EASE = "expo.out";

type Q = <T extends Element = HTMLElement>(s: string, el?: ParentNode) => T[];

/**
 * A gentle loop for each highlight tile, so every card stays alive while on screen
 * (transform and opacity only; the language tile also swaps a class for its colour).
 */
function buildLoop(tile: HTMLElement, q: Q): gsap.core.Timeline | null {
  const kind = tile.dataset.anim;
  const loop = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.8 });

  if (kind === "cite") {
    const [qb, ab] = q(".ap-mini .ap-b", tile);
    const src = tile.querySelector(".ap-mini .ap-b-src");
    loop
      .to(
        src,
        {
          scale: 1.06,
          duration: 0.3,
          yoyo: true,
          repeat: 1,
          ease: "power2.out",
          transformOrigin: "0 50%",
        },
        1,
      )
      .to(
        [qb, ab],
        { opacity: 0, y: -10, duration: 0.4, stagger: 0.08, ease: "power2.in" },
        3,
      )
      .fromTo(
        qb,
        { opacity: 0, x: 24, y: 0, scale: 0.9 },
        { opacity: 1, x: 0, scale: 1, duration: 0.6, ease: "back.out(1.6)" },
        3.6,
      )
      .fromTo(
        ab,
        { opacity: 0, x: -24, y: 0, scale: 0.9 },
        { opacity: 1, x: 0, scale: 1, duration: 0.6, ease: "back.out(1.6)" },
        4.2,
      );
    return loop;
  }

  if (kind === "count") {
    const num = tile.querySelector<HTMLElement>(".ap-count");
    const bar = tile.querySelector(".ap-bar span");
    const to = Number(num?.dataset.to || 60);
    const st = { v: to };
    loop
      .to(bar, { opacity: 0, duration: 0.3 }, 2.4)
      .set(bar, { scaleX: 0, opacity: 1 })
      .set(st, { v: 0 })
      .add("fill")
      .to(bar, { scaleX: 1, duration: 1.6, ease: "power2.inOut" }, "fill")
      .to(
        st,
        {
          v: to,
          duration: 1.6,
          ease: "power2.inOut",
          onUpdate: () => {
            if (num) num.textContent = String(Math.round(st.v));
          },
        },
        "fill",
      )
      .fromTo(
        num,
        { scale: 1 },
        {
          scale: 1.08,
          duration: 0.25,
          yoyo: true,
          repeat: 1,
          transformOrigin: "0 100%",
        },
      );
    return loop;
  }

  if (kind === "rows") {
    const rows = q(".ap-pages li", tile);
    const counts = q<HTMLElement>(".ap-count", tile);

    if (!counts.length) {
      // Public pages: a "checking" wave runs down the list; In pulses, Out shakes its head.
      rows.forEach((row, k) => {
        const at = 0.6 + k * 0.45;
        const pill = row.querySelector("i");
        loop.to(
          row,
          { x: 8, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out" },
          at,
        );
        if (pill?.classList.contains("is-on")) {
          loop.to(
            pill,
            {
              scale: 1.3,
              duration: 0.25,
              yoyo: true,
              repeat: 1,
              ease: "back.out(3)",
            },
            at + 0.1,
          );
        } else if (pill) {
          loop.to(
            pill,
            {
              keyframes: { x: [-4, 4, -3, 3, 0] },
              duration: 0.5,
              ease: "none",
            },
            at + 0.1,
          );
        }
      });
      loop.to({}, { duration: 1.4 });
      return loop;
    }

    // Missed questions: the counts keep ticking up, then settle back.
    const base = counts.map((c) => Number(c.dataset.to || 0));
    const n = [...base];
    const bump = (k: number) => {
      const c = counts[k];
      n[k] += 1;
      c.textContent = String(n[k]);
      gsap.fromTo(
        c,
        { scale: 1.45 },
        {
          scale: 1,
          duration: 0.6,
          ease: "back.out(3)",
          transformOrigin: "100% 50%",
        },
      );
      gsap.fromTo(
        rows[k],
        { x: 0 },
        { x: 6, duration: 0.2, yoyo: true, repeat: 1, ease: "power2.out" },
      );
    };
    loop
      .call(() => bump(0), undefined, 0.8)
      .call(() => bump(1), undefined, 1.8)
      .call(() => bump(0), undefined, 2.8)
      .call(() => bump(0), undefined, 3.8)
      .to(counts, { opacity: 0, duration: 0.3 }, 5)
      .call(
        () =>
          counts.forEach((c, k) => {
            n[k] = base[k];
            c.textContent = String(base[k]);
          }),
        undefined,
        5.3,
      )
      .to(counts, { opacity: 1, duration: 0.3 }, 5.35);
    return loop;
  }

  if (kind === "langs") {
    const chips = q(".ap-langs span", tile);
    chips.forEach((chip, k) => {
      const at = k * 0.9;
      loop.call(
        () => {
          chips.forEach((c) => c.classList.toggle("is-hot", c === chip));
          gsap.fromTo(
            chip,
            { scale: 1 },
            {
              scale: 1.15,
              duration: 0.3,
              yoyo: true,
              repeat: 1,
              ease: "power2.out",
            },
          );
        },
        undefined,
        at,
      );
    });
    loop.to({}, { duration: 0.9 });
    return loop;
  }
  return null;
}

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

        // ---------- 2. Manifesto words ----------
        const words = q(".ap-words .w");
        if (words.length) {
          gsap.fromTo(
            words,
            { opacity: 0.16 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.1,
              scrollTrigger: {
                trigger: ".ap-read",
                start: "top top",
                end: mobile ? "+=110%" : "+=140%",
                pin: true,
                scrub: 0.5,
                anticipatePin: 1,
              },
            },
          );
        }

        // ---------- 3. Section headings and ledes rise in ----------
        q(".ap-sec-t, .ap-lede").forEach((el) => {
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

        // ---------- 4. Tiles: each card has its own entrance ----------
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

          const kind = tile.dataset.anim;
          if (kind === "cite") {
            const [qb, ab] = q(".ap-mini .ap-b", tile);
            const src = tile.querySelector(".ap-mini .ap-b-src");
            tl.fromTo(
              qb,
              { opacity: 0, x: 24, scale: 0.9 },
              {
                opacity: 1,
                x: 0,
                scale: 1,
                duration: 0.6,
                ease: "back.out(1.6)",
              },
              0.35,
            )
              .fromTo(
                ab,
                { opacity: 0, x: -24, scale: 0.9 },
                {
                  opacity: 1,
                  x: 0,
                  scale: 1,
                  duration: 0.6,
                  ease: "back.out(1.6)",
                },
                0.75,
              )
              .fromTo(
                src,
                { opacity: 0, y: 6 },
                { opacity: 1, y: 0, duration: 0.5, ease: EASE },
                1.1,
              );
          }
          if (kind === "count") {
            const num = tile.querySelector<HTMLElement>(".ap-count");
            const bar = tile.querySelector(".ap-bar span");
            const state = { v: 0 };
            if (num) num.textContent = "0";
            tl.fromTo(
              bar,
              { scaleX: 0 },
              { scaleX: 1, duration: 1.6, ease: "power2.inOut" },
              0.3,
            ).to(
              state,
              {
                v: Number(num?.dataset.to || 60),
                duration: 1.6,
                ease: "power2.inOut",
                onUpdate: () => {
                  if (num) num.textContent = String(Math.round(state.v));
                },
              },
              0.3,
            );
          }
          if (kind === "rows") {
            const rows = q(".ap-pages li", tile);
            const pills = q(".ap-pages i", tile);
            const counts = q<HTMLElement>(".ap-count", tile);
            tl.fromTo(
              rows,
              { opacity: 0, x: -20 },
              { opacity: 1, x: 0, duration: 0.6, stagger: 0.12, ease: EASE },
              0.35,
            );
            if (pills.length)
              tl.fromTo(
                pills,
                { scale: 0.4, opacity: 0 },
                {
                  scale: 1,
                  opacity: 1,
                  duration: 0.45,
                  stagger: 0.12,
                  ease: "back.out(2.2)",
                },
                0.6,
              );
            counts.forEach((c) => {
              const st = { v: 0 };
              c.textContent = "0";
              tl.to(
                st,
                {
                  v: Number(c.dataset.to || 0),
                  duration: 1,
                  ease: "power2.out",
                  onUpdate: () => {
                    c.textContent = String(Math.round(st.v));
                  },
                },
                0.6,
              );
            });
          }
          if (kind === "langs") {
            const chips = q(".ap-langs span", tile);
            tl.fromTo(
              chips,
              { opacity: 0, y: 24, scale: 0.8 },
              {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.6,
                stagger: 0.08,
                ease: "back.out(1.8)",
              },
              0.35,
            );
            tl.add(() => {
              chips.forEach((c, k) =>
                gsap.to(c, {
                  y: k % 2 ? -5 : 5,
                  duration: 2 + k * 0.3,
                  ease: "sine.inOut",
                  yoyo: true,
                  repeat: -1,
                }),
              );
            });
          }

          // ---------- 4b. Each tile keeps moving while it is on screen ----------
          const loop = buildLoop(tile, q);
          if (!loop) return;
          let entered = false;
          let visible = false;
          const sync = () => (entered && visible ? loop.play() : loop.pause());
          tl.eventCallback("onComplete", () => {
            entered = true;
            sync();
          });
          ScrollTrigger.create({
            trigger: tile,
            start: "top bottom",
            end: "bottom top",
            onToggle: (self) => {
              visible = self.isActive;
              sync();
            },
          });
        });

        // ---------- 5. "I don't know." grows to fill the screen ----------
        gsap.fromTo(
          ".ap-idk-word",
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

        return () => root.classList.remove("is-live");
      },
    );
    return () => mm.revert();
  }, []);
  return null;
}
