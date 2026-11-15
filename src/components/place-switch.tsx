"use client";
import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
gsap.registerPlugin(useGSAP);
const kinds = [
  {
    name: "A store",
    note: "Shipping and returns, from the pages already written. Not a Shopify app.",
    question: "Do you ship to Canada?",
    answer: "We ship across the United Kingdom and to Canada.",
    source: "Shipping & returns",
  },
  {
    name: "A salon",
    note: "Hours and a visit request. The shop confirms the time.",
    question: "What are your opening hours?",
    answer: "Open Tuesday to Saturday, 10am to 6pm.",
    source: "Visit the shop",
  },
  {
    name: "A clinic",
    note: "Only the public page. A missing policy becomes an email, not a guess.",
    question: "Do you take walk-ins?",
    answer:
      "I don’t know from our website. Leave your email and the shop can follow up.",
    source: "Not on the website",
  },
  {
    name: "A corner shop",
    note: "A homepage and a visit page are enough to open a counter.",
    question: "Are dogs welcome?",
    answer: "Dogs are welcome in the shop.",
    source: "Visit the shop",
  },
];

const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function PlaceSwitch() {
  const [index, setIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const first = useRef(true);
  const kind = kinds[index];

  // The underline sits under the active tab; it is moved with transforms
  // only (x, y, scaleX of a 100px line), measured from the tab itself.
  useGSAP(
    () => {
      const el = root.current!;
      const line = el.querySelector(".place-indicator");
      const tabs = el.querySelectorAll<HTMLElement>("[role=tab]");
      const tab = tabs[index];
      const to = {
        x: tab.offsetLeft,
        y: tab.offsetTop + tab.offsetHeight,
        scaleX: tab.offsetWidth / 100,
      };
      if (first.current || reduced()) gsap.set(line, to);
      else gsap.to(line, { ...to, duration: 0.6, ease: "power4.inOut" });
      if (!first.current && !reduced())
        gsap.fromTo(
          el.querySelectorAll(".place-stage > p, .place-exchange > p"),
          { y: 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.45,
            ease: "expo.out",
            stagger: 0.12,
            onComplete: () => {
              busy.current = false;
            },
          },
        );
      first.current = false;
      const onResize = () => {
        const t = el.querySelectorAll<HTMLElement>("[role=tab]")[index];
        gsap.set(line, { x: t.offsetLeft, y: t.offsetTop + t.offsetHeight, scaleX: t.offsetWidth / 100 });
      };
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    },
    { scope: root, dependencies: [index] },
  );

  function select(i: number) {
    if (i === index || busy.current) return;
    if (reduced()) return setIndex(i);
    busy.current = true;
    gsap.to(root.current!.querySelectorAll(".place-stage > p, .place-exchange > p"), {
      y: -12,
      opacity: 0,
      duration: 0.35,
      ease: "power4.inOut",
      onComplete: () => setIndex(i),
    });
  }

  return (
    <div className="place-switch" ref={root}>
      <div className="place-tabs" role="tablist" aria-label="Kinds of shop">
        {kinds.map((item, i) => (
          <button
            key={item.name}
            type="button"
            role="tab"
            aria-selected={i === index}
            onClick={() => select(i)}
          >
            {item.name}
          </button>
        ))}
        <span className="place-indicator" aria-hidden="true" />
      </div>
      <div className="place-stage" role="tabpanel">
        <p>{kind.note}</p>
        <div className="place-exchange">
          <p className="place-q">{kind.question}</p>
          <p className="place-a">{kind.answer}</p>
          <p className="place-source">{kind.source}</p>
        </div>
      </div>
    </div>
  );
}
