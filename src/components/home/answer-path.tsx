"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STEPS = [
  ["A visitor asks", "“Do you take returns on sale items?”"],
  ["Search your pages", "Only the text Welcly stored from your site, nothing else."],
  ["Find the passage", "“Sale items can be returned within 14 days.” on /returns"],
  ["Answer with the source", "In your words, with a link to the page."],
];

/** How an answer is made: a real sequence, so it is numbered. */
export function AnswerPath() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top 75%", once: true } });
        tl.from(".path-step", { opacity: 0, y: 16, duration: 0.6, stagger: 0.18, ease: "power3.out" })
          .from(".path-pulse", { scaleX: 0, duration: 1.2, ease: "power3.out" }, 0)
          .from(".path-miss", { opacity: 0, y: 16, duration: 0.6, ease: "power3.out" }, ">-0.2");
      });
      return () => mm.revert();
    },
    { scope: root },
  );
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
