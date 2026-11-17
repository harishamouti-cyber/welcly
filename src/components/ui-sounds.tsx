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
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}
