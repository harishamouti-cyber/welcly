"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const STEPS = [
  ["A visitor asks", "Do you take returns on sale items?"],
  ["Search your pages", "Only the text Welcly stored from your site, nothing else."],
  ["Find the passage", "Sale items can be returned within 14 days. Found on /returns"],
  ["Answer with the source", "In your words, with a link to the page."],
];

/** How an answer is made: a real sequence, so it is numbered. */
export function AnswerPath() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const steps = el.querySelectorAll(".path-step");
        const pulse = el.querySelector(".path-pulse");
        const miss = el.querySelector(".path-miss");
        const tl = gsap.timeline();
        if (steps.length) {
          tl.fromTo(
            steps,
            { opacity: 0.25, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              stagger: 0.08,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
          );
        }
        if (pulse) {
          tl.fromTo(
            pulse,
            { scaleX: 0 },
            { scaleX: 1, duration: 0.85, ease: "power3.out", clearProps: "transform" },
            0,
          );
        }
        if (miss) {
          tl.fromTo(
            miss,
            { opacity: 0.25, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              ease: "expo.out",
              clearProps: "transform,opacity",
            },
            ">-0.25",
          );
        }
      },
      { threshold: 0.04, rootMargin: "40px 0px 0px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="path" ref={root}>
      <div className="path-rail" aria-hidden="true">
        <span className="path-pulse" />
      </div>
      <ol className="path-steps">
        {STEPS.map(([t, d], i) => (
          <li className="path-step" key={t}>
            <span className="path-n">{i + 1}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </li>
        ))}
      </ol>
      <div className="path-miss">
        <h3>When no page says it</h3>
        <p>
          It answers “I don’t know”, offers to take an email for the shop, and logs the question in
          Missed questions. Similar misses are grouped, so you write the answer once.
        </p>
      </div>
    </div>
  );
}
