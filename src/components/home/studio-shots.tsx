"use client";

import Image from "next/image";
import { useState } from "react";

const SHOTS = [
  {
    id: "settings",
    label: "Settings",
    src: "/studio/settings.jpg",
    alt: "Welcly Studio settings: chatbot name, tone, lead capture and booking switches, with a live preview of the chat widget.",
  },
  {
    id: "reading",
    label: "Reading your pages",
    src: "/studio/preview.jpg",
    alt: "Welcly Studio while it reads a website: a progress bar of pages read and the first steps to preview and share the chatbot.",
  },
] as const;

/** Real Studio screenshots (captured from a draft built from example.com). */
export function StudioShots() {
  const [active, setActive] = useState<(typeof SHOTS)[number]["id"]>("settings");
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
              <Image src={s.src} alt={s.alt} width={2880} height={s.id === "settings" ? 1800 : 1320} sizes="(max-width: 900px) 100vw, 1200px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
