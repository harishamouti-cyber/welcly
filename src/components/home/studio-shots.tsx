"use client";

import Image from "next/image";
import { useState } from "react";

const SHOTS = [
  {
    id: "home",
    label: "Get it live",
    src: "/studio/home.jpg",
    alt: "Welcly Studio home: a setup checklist with two of five steps done, and the live chatbot beside it.",
  },
  {
    id: "knowledge",
    label: "Pages it reads",
    src: "/studio/knowledge.jpg",
    alt: "Welcly Studio knowledge: every page the chatbot read, each with a Leave out button.",
  },
  {
    id: "settings",
    label: "Appearance",
    src: "/studio/settings.jpg",
    alt: "Welcly Studio appearance: chatbot name, tone, lead capture and booking switches, with a live preview of the chat widget.",
  },
] as const;

/** Real Studio screenshots (captured from a draft chatbot). */
export function StudioShots() {
  const [active, setActive] = useState<(typeof SHOTS)[number]["id"]>("home");
  return (
    <div className="shots">
      <div className="seg" role="tablist" aria-label="Studio screen">
        {SHOTS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`shot-tab-${s.id}`}
            aria-selected={active === s.id}
            aria-controls={`shot-${s.id}`}
            onClick={() => setActive(s.id)}
          >
            {active === s.id && <span className="seg-pill" />}
            <span className="seg-label">{s.label}</span>
          </button>
        ))}
      </div>
      <div className="shots-frame">
        <div className="shots-bar" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="shots-stack">
          {SHOTS.map((s) => (
            <div
              key={s.id}
              id={`shot-${s.id}`}
              role="tabpanel"
              aria-labelledby={`shot-tab-${s.id}`}
              className="shots-img"
              data-active={active === s.id || undefined}
              hidden={active !== s.id}
            >
              <Image src={s.src} alt={s.alt} width={2880} height={1800} sizes="(max-width: 900px) 100vw, 1200px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
