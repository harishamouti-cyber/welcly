"use client";
import { useEffect } from "react";

/** Konami-ish: type M-A-E to briefly flash the open-counter mark. */
export function EasterEgg() {
  useEffect(() => {
    const seq = ["m", "a", "e"];
    let i = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === seq[i]) {
        i += 1;
        if (i === seq.length) {
          i = 0;
          document.documentElement.classList.add("mae-egg");
          window.setTimeout(
            () => document.documentElement.classList.remove("mae-egg"),
            1800,
          );
        }
      } else {
        i = e.key.toLowerCase() === seq[0] ? 1 : 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
