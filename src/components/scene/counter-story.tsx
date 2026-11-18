"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CreateMae } from "@/components/create-mae";
import { ScreenChat } from "./screen-chat";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CounterScene = dynamic(() => import("./counter-scene").then((m) => m.CounterScene), {
  ssr: false,
});

const CHAPTERS = [
  {
    at: [0.09, 0.22],
    title: "Paste your website",
    body: "One field. Welcly fetches only the public pages on the host you paste, with a page cap and timeouts. No forms, no answers to write.",
  },
  {
    at: [0.24, 0.4],
    title: "It reads every page",
    body: "Shipping, hours, returns, products, booking. The words are stored as they are, so each answer can point back to the page it came from.",
  },
  {
    at: [0.43, 0.6],
    title: "The chatbot docks on your site",
    body: "One script tag before the closing body tag, or an iframe. It only loads on the domains you allow.",
  },
  {
    at: [0.62, 0.78],
    title: "Visitors get your answers",
    body: "In your words, with the source page. Product cards with prices. A booking in your open slots. When the page is silent, it says it does not know.",
  },
  {
    at: [0.8, 0.9],
    title: "Leads and bookings come in",
    body: "An email when it should not guess, a booked visit, and the questions it missed, waiting in your Studio and in the Monday report.",
  },
  {
    at: [0.93, 1],
    title: "Now ask it yourself",
    body: "The laptop is live. Type a question to Northbank Coffee, our sample café. Every answer comes from its pages, with the source.",
    stillBody: "Ask Northbank Coffee, our sample café, anything. Every answer comes from its pages, with the source.",
  },
] as const;

const QUERY = "(min-width: 901px) and (prefers-reduced-motion: no-preference)";

export function CounterStory() {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"off" | "live" | "still">("off");
  const progress = useRef(0);
  const [ready, setReady] = useState(false);
  const onFirstFrame = useCallback(() => setReady(true), []);

  useEffect(() => {
    const gl = !!document.createElement("canvas").getContext("webgl2");
    const media = window.matchMedia(QUERY);
    const apply = () => setMode(!gl ? "off" : media.matches ? "live" : "still");
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".room-hero-sub", { opacity: 0, y: 16, duration: 0.9, delay: 0.35, ease: "expo.out" });
      });
      mm.add(QUERY, () => {
        const q = gsap.utils.selector(root);
        const chapters = q(".room-chapter");
        const dots = q(".room-index li");
        gsap.set(chapters, { autoAlpha: 0, y: 24 });
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "+=6400",
            pin: ".room-pin",
            scrub: 0.8,
            anticipatePin: 1,
            onUpdate: (self) => {
              progress.current = self.progress;
              const active = CHAPTERS.findIndex((c) => self.progress >= c.at[0] - 0.02 && self.progress <= c.at[1]);
              dots.forEach((d, i) => d.classList.toggle("is-active", i === active));
            },
          },
        });
        tl.to(q(".room-hero"), { autoAlpha: 0, y: -32, duration: 0.06 }, 0.03);
        CHAPTERS.forEach((c, i) => {
          tl.to(chapters[i], { autoAlpha: 1, y: 0, duration: 0.03 }, c.at[0]);
          if (i < CHAPTERS.length - 1) tl.to(chapters[i], { autoAlpha: 0, y: -24, duration: 0.03 }, c.at[1] - 0.03);
        });
        tl.set({}, {}, 1);
        // This pin adds a lot of height above every later section: re-measure in page order.
        ScrollTrigger.sort();
        ScrollTrigger.refresh();
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [mode], revertOnUpdate: true },
  );

  return (
    <section
      className="room"
      ref={root}
      aria-labelledby="hero-title"
      data-mode={mode}
      data-ready={ready ? "" : undefined}
    >
      <div className="room-pin">
        <div className="room-stage">
          {mode !== "off" && (
            <CounterScene
              progress={progress}
              still={mode === "still"}
              onFirstFrame={onFirstFrame}
              screen={mode === "live" ? <ScreenChat /> : undefined}
            />
          )}
        </div>
        <div className="room-scrim" aria-hidden="true" />
        <div className="room-hero">
          <p className="room-lead">For any business with a website</p>
          <h1 id="hero-title" data-hero>
            A chatbot for your business, built from your own website.
          </h1>
          <div className="room-hero-sub">
            <p>
              Paste your website. Welcly reads your public pages and builds Mae. She answers
              visitors only from those pages, books visits, and takes an email when she should not
              guess.
            </p>
            <CreateMae />
          </div>
        </div>
        <ol className="room-chapters" aria-label="How Welcly works">
          {CHAPTERS.map((c, i) => (
            <li className="room-chapter" key={c.title}>
              <span className="room-n">Step {i + 1} of 6</span>
              <h2>{c.title}</h2>
              <p>{mode !== "live" && "stillBody" in c ? c.stillBody : c.body}</p>
              {mode !== "live" && "stillBody" in c ? (
                <Link className="room-try" href="/example">
                  Open the sample shop
                </Link>
              ) : null}
            </li>
          ))}
        </ol>
        <ol className="room-index" aria-hidden="true">
          {CHAPTERS.map((c, i) => (
            <li key={c.title}>{i + 1}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}
