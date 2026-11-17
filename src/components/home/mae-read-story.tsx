"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { MaeReadHandle } from "./mae-read-canvas";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const MaeReadCanvas = dynamic(
  () => import("./mae-read-canvas").then((mod) => mod.MaeReadCanvas),
  { ssr: false },
);

const CHAPTERS = [
  {
    n: "I",
    kicker: "The page",
    title: "A public page, in the room.",
    body: "Mae only reads what the shop already published. Shipping, hours, the mug at $28.",
  },
  {
    n: "II",
    kicker: "She reads",
    title: "The page folds into Mae.",
    body: "Fragments leave the site and gather in one moss light. Nothing is invented on the way.",
  },
  {
    n: "III",
    kicker: "She docks",
    title: "Then she sits on the counter.",
    body: "The light becomes the chat widget on the shop’s laptop. One script. The same Mae.",
  },
  {
    n: "IV",
    kicker: "A time",
    title: "A visitor can take a time.",
    body: "You set the open slots. They pick one in the chat. You see it, and get the email.",
  },
  {
    n: "V",
    kicker: "A miss",
    title: "A question she cannot answer stays.",
    body: "Similar misses group together. Add an answer once and it joins her knowledge.",
  },
  {
    n: "VI",
    kicker: "A lead",
    title: "A name, when she should ask.",
    body: "Email and phone, when she does not know, when they book, or when you are closed.",
  },
] as const;

function Still() {
  return (
    <div className="mae-read-still" aria-hidden="true">
      <div className="mae-read-still-page">
        <span>your-shop.com</span>
        <strong>Do you ship to Canada?</strong>
      </div>
      <div className="mae-read-still-orb" />
      <div className="mae-read-still-laptop">
        <span>Mae</span>
      </div>
    </div>
  );
}

/** Signature scroll: a shop page is read into Mae, then docks as the widget. */
export function MaeReadStory() {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<MaeReadHandle | null>(null);
  const onReady = useCallback((handle: MaeReadHandle) => {
    scene.current = handle;
  }, []);
  const [webgl, setWebgl] = useState(false);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const media = window.matchMedia(
      "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
    );
    const apply = () => setWebgl(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useGSAP(
    () => {
      const el = root.current;
      if (!el || !webgl) return;
      const items = gsap.utils.toArray<HTMLElement>(".mae-read-index button");
      const show = (index: number) => {
        setChapter(index);
        items.forEach((btn, i) => {
          btn.classList.toggle("is-active", i === index);
          btn.setAttribute("aria-current", i === index ? "true" : "false");
        });
      };

      const trigger = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "+=3200",
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        onUpdate: (self) => {
          scene.current?.setProgress(self.progress);
          const index = Math.min(
            CHAPTERS.length - 1,
            Math.floor(self.progress * CHAPTERS.length),
          );
          if (index !== Number(el.dataset.chapter || 0)) {
            el.dataset.chapter = String(index);
            show(index);
          }
        },
      });
      return () => trigger.kill();
    },
    { scope: root, dependencies: [webgl] },
  );

  const active = CHAPTERS[chapter];

  return (
    <section
      className="mae-read"
      ref={root}
      aria-labelledby="mae-read-title"
      data-webgl={webgl ? "on" : "off"}
    >
      <div className="mae-read-pin">
        <ol className="mae-read-index">
          {CHAPTERS.map((item, index) => (
            <li key={item.n}>
              <button
                type="button"
                className={index === 0 ? "is-active" : undefined}
                aria-current={index === 0 ? "true" : undefined}
                aria-label={`${item.n} ${item.kicker}`}
                onClick={() => {
                  const trigger = ScrollTrigger.getAll().find(
                    (item) => item.trigger === root.current,
                  );
                  if (!trigger) {
                    setChapter(index);
                    return;
                  }
                  const next =
                    trigger.start +
                    ((index + 0.5) / CHAPTERS.length) * (trigger.end - trigger.start);
                  window.scrollTo({ top: next, behavior: "smooth" });
                }}
              >
                <span>{item.n}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="mae-read-stage">
          {webgl ? <MaeReadCanvas onReady={onReady} /> : <Still />}
        </div>
        <div className="mae-read-copy">
          <p className="mae-read-kicker">
            {active.n} — {active.kicker}
          </p>
          <h2 id="mae-read-title">{active.title}</h2>
          <p>{active.body}</p>
        </div>
      </div>
    </section>
  );
}
