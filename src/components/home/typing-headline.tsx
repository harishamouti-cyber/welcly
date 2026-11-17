"use client";
import { useEffect, useState } from "react";

const LINES = [
  "has an AI chatbot.",
  "answered by Mae.",
  "open for questions.",
];

export function TypingHeadline() {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      const id = window.setTimeout(() => setText(LINES[0]), 0);
      return () => window.clearTimeout(id);
    }
    const full = LINES[index];
    const delay = deleting ? 28 : 48;
    const t = window.setTimeout(() => {
      if (!deleting) {
        const next = full.slice(0, text.length + 1);
        setText(next);
        if (next === full) {
          window.setTimeout(() => setDeleting(true), 1600);
        }
      } else {
        const next = full.slice(0, Math.max(0, text.length - 1));
        setText(next);
        if (!next) {
          setDeleting(false);
          setIndex((i) => (i + 1) % LINES.length);
        }
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [text, deleting, index]);

  return (
    <h1 className="hero-type" data-hero>
      Your shop,
      <br />
      <span className="hero-type-line" aria-live="polite">
        {text}
        <span className="hero-caret" aria-hidden="true" />
      </span>
    </h1>
  );
}
