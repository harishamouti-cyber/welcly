"use client";
import { gsap } from "gsap";

/**
 * The handover from the wait screen into Studio: five columns rise over the screen carrying the
 * shop's address, the route changes underneath, then the columns lift away to reveal Studio.
 *
 * The curtain is plain DOM on <body>, outside React, so it survives the route change and the
 * wait screen unmounting. Transform and opacity only. Callers skip it under reduced motion.
 */
const COLUMNS = 5;
const EASE = "expo.inOut";

let active: HTMLDivElement | null = null;

function build(label: string) {
  const root = document.createElement("div");
  root.className = "wl-exit";
  root.setAttribute("aria-hidden", "true");
  for (let i = 0; i < COLUMNS; i++)
    root.appendChild(document.createElement("i"));
  const text = document.createElement("p");
  text.className = "wl-exit-label";
  const clip = document.createElement("span");
  clip.className = "wl-exit-clip";
  for (const ch of label) {
    const span = document.createElement("span");
    span.textContent = ch;
    clip.appendChild(span);
  }
  const sub = document.createElement("span");
  sub.className = "wl-exit-sub";
  sub.textContent = "Opening your Studio";
  text.append(clip, sub);
  root.appendChild(text);
  document.body.appendChild(root);
  return root;
}

/** Columns rise, then the address rises inside them. Resolves when the screen is covered. */
export function closeCurtain(label: string): Promise<void> {
  active?.remove();
  const root = build(label);
  active = root;
  const cols = root.querySelectorAll("i");
  const chars = root.querySelectorAll(".wl-exit-clip span");
  const sub = root.querySelector(".wl-exit-sub");
  return new Promise((resolve) => {
    gsap
      .timeline({ onComplete: () => resolve() })
      .set(cols, { scaleY: 0, transformOrigin: "50% 100%" })
      .set(chars, { yPercent: 110 })
      .set(sub, { autoAlpha: 0, y: 12 })
      .to(cols, { scaleY: 1, duration: 0.8, ease: EASE, stagger: 0.06 })
      .to(
        chars,
        { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.02 },
        "-=0.35",
      )
      .to(
        sub,
        { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out" },
        "-=0.5",
      );
  });
}

/**
 * Lifts the curtain once the browser is on `path` and the new page has painted. Gives up after
 * a few seconds so a slow route can never leave the screen covered.
 */
export function openCurtainOn(path: string) {
  const root = active;
  if (!root) return;
  const started = performance.now();
  const lift = () => {
    if (active !== root) return;
    active = null;
    const cols = root.querySelectorAll("i");
    const text = root.querySelector(".wl-exit-label");
    gsap
      .timeline({ onComplete: () => root.remove() })
      .to(text, {
        yPercent: -40,
        autoAlpha: 0,
        duration: 0.5,
        ease: "power3.in",
      })
      .set(cols, { transformOrigin: "50% 0%" })
      .to(
        cols,
        { scaleY: 0, duration: 0.8, ease: EASE, stagger: 0.06 },
        "-=0.15",
      );
  };
  const check = () => {
    if (active !== root) return;
    if (window.location.pathname === path) {
      // Two frames after the URL changes, Studio has rendered; a short beat lets it settle.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => window.setTimeout(lift, 180)),
      );
      return;
    }
    if (performance.now() - started > 8000) return lift();
    window.setTimeout(check, 60);
  };
  check();
}
