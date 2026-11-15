"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// F11: a marquee of real shopper questions that speeds up with scroll velocity.
const questions = [
  "Do you ship to Canada?",
  "What are your opening hours?",
  "Are the mugs dishwasher safe?",
  "Do you take returns?",
  "Is there parking nearby?",
  "Are dogs welcome?",
  "Do you gift wrap?",
  "Can I collect in store?",
  "Do you restock sold-out items?",
  "What's your phone number?",
];

export function QuestionMarquee() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const track = root.current!.querySelector<HTMLElement>(".marquee-track")!;
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        // The track holds the list twice; -50% lands on the seam, seamless.
        const loop = gsap.to(track, {
          xPercent: -50,
          duration: 28,
          ease: "none",
          repeat: -1,
        });
        let decay: number | undefined;
        let hovered = false;
        const st = ScrollTrigger.create({
          trigger: root.current,
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => {
            if (hovered) return;
            const v = Math.abs(self.getVelocity());
            const target = 1 + gsap.utils.clamp(0, 5, v / 220);
            gsap.to(loop, { timeScale: target, duration: 0.2, overwrite: true });
            if (decay) window.clearTimeout(decay);
            decay = window.setTimeout(
              () => !hovered && gsap.to(loop, { timeScale: 1, duration: 0.8 }),
              160,
            );
          },
        });
        // Fine pointers can stop the line to read a question.
        const el = root.current!;
        const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
        const pause = () => {
          hovered = true;
          gsap.to(loop, { timeScale: 0, duration: 0.6, ease: "power3.out", overwrite: true });
        };
        const resume = () => {
          hovered = false;
          gsap.to(loop, { timeScale: 1, duration: 0.6, ease: "power3.out", overwrite: true });
        };
        if (fine) {
          el.addEventListener("pointerenter", pause);
          el.addEventListener("pointerleave", resume);
        }
        return () => {
          el.removeEventListener("pointerenter", pause);
          el.removeEventListener("pointerleave", resume);
          if (decay) window.clearTimeout(decay);
          st.kill();
          loop.kill();
        };
      });
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section className="marquee" ref={root} aria-label="Questions shoppers ask">
      <span className="marquee-label">Questions shoppers actually ask</span>
      <div className="marquee-track">
        {questions.map((q) => (
          <span className="marquee-chip" key={q}>
            {q}
          </span>
        ))}
        {questions.map((q) => (
          <span className="marquee-chip" key={`dup-${q}`} aria-hidden="true">
            {q}
          </span>
        ))}
      </div>
    </section>
  );
}
