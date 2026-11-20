"use client";
import { useEffect, useState } from "react";

/** Optional subtle UI sounds — off by default. */
export function UiSounds() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        setOn(localStorage.getItem("welcly-sounds") === "1");
      } catch {
        /* private mode */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!on) return;
    const play = () => {
      try {
        const ctx = new AudioContext();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = 520;
        g.gain.value = 0.02;
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
        o.stop(ctx.currentTime + 0.14);
      } catch {
        /* autoplay / unsupported */
      }
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("button, a.btn")) play();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [on]);

  return (
    <button
      type="button"
      className="sound-toggle"
      aria-pressed={on}
      aria-label="UI sounds"
      title={on ? "Mute UI sounds" : "Enable subtle UI sounds"}
      onClick={() => {
        const next = !on;
        setOn(next);
        try {
          localStorage.setItem("welcly-sounds", next ? "1" : "0");
        } catch {
          /* ignore */
        }
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6M21 9l-5 6" />}
      </svg>
      <span className="sound-label">{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
