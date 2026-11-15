"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Mark } from "./brand";
gsap.registerPlugin(useGSAP);

const QUESTION = "Do you ship to Canada?";
const ANSWER = "We ship across the United Kingdom and to Canada.";

// The markup is the finished conversation; motion hides it first, so
// reduced motion and no-JS read it as-is.
function Typed({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((c, i) => (
          <span className="hc-char" key={i}>
            {c}
          </span>
        ))}
      </span>
    </>
  );
}

export function HeroChat() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const q = root.current!.querySelector(".hc-q")!;
        const a = root.current!.querySelector(".hc-a")!;
        const dots = root.current!.querySelector(".hc-dots")!;
        const cite = root.current!.querySelector(".hc-cite")!;
        const qChars = q.querySelectorAll(".hc-char");
        const aChars = a.querySelectorAll(".hc-char");
        gsap.set([q, a, cite, ...qChars, ...aChars], { opacity: 0 });
        gsap
          .timeline({ delay: 0.9 })
          .set(q, { opacity: 1 })
          .to(qChars, { opacity: 1, duration: 0.01, stagger: 0.045 })
          .to(dots, { opacity: 1, duration: 0.3, ease: "expo.out" }, "+=0.3")
          .to(dots, { opacity: 0, duration: 0.2, ease: "expo.out" }, "+=0.9")
          .set(a, { opacity: 1 })
          .to(aChars, { opacity: 1, duration: 0.01, stagger: 0.018 })
          .to(cite, { opacity: 1, duration: 0.6, ease: "expo.out" });
      });
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <div className="hero-chat" ref={root}>
      <div className="hero-chat-head">
        <span className="hero-chat-avatar">
          <Mark inverse />
        </span>
        <div>
          <b>The Stillroom</b>
          <span>
            <span className="status-dot" /> Your shop clerk
          </span>
        </div>
      </div>
      <div className="hero-chat-log">
        <p className="hc-b clerk">
          Hello, welcome to The Stillroom. What can I help you find?
        </p>
        <p className="hc-b visitor hc-q">
          <Typed text={QUESTION} />
        </p>
        <p className="hc-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </p>
        <div className="hc-b clerk hc-a">
          <Typed text={ANSWER} />
          <span className="hc-cite">Shipping · stillroom.example</span>
        </div>
      </div>
    </div>
  );
}
