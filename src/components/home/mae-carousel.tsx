"use client";
import { useEffect, useState } from "react";
import { Mark } from "@/components/brand";

const CARDS = [
  {
    kind: "product",
    title: "Stoneware mug",
    body: "$28 · Speckled · 350ml",
    meta: "From your catalog",
  },
  {
    kind: "booked",
    title: "Booked Tue 4pm",
    body: "Tableware consultation held for the visitor.",
    meta: "Visit request",
  },
  {
    kind: "email",
    title: "Email saved",
    body: "Mae took an email when the answer was not on the site.",
    meta: "Honest handoff",
  },
  {
    kind: "ship",
    title: "Do you ship to Canada?",
    body: "Yes — quoted from your shipping page, never invented.",
    meta: "Grounded answer",
  },
] as const;

export function MaeCarousel() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const id = window.setInterval(
      () => setActive((i) => (i + 1) % CARDS.length),
      4200,
    );
    return () => window.clearInterval(id);
  }, []);

  const card = CARDS[active];

  return (
    <aside className="mae-carousel" aria-roledescription="carousel">
      <div className="mae-carousel-panel">
        <div className="mae-carousel-texture" aria-hidden="true" />
        <div className="mae-carousel-stage">
          <article
            className={`mae-card mae-card-${card.kind}`}
            key={card.title}
            aria-live="polite"
          >
            <header>
              <Mark inverse />
              <span>{card.meta}</span>
            </header>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
            <footer>
              <span className="status-dot" /> Mae
            </footer>
          </article>
        </div>
        <div className="mae-carousel-nav">
          <button
            type="button"
            aria-label="Previous Mae card"
            onClick={() =>
              setActive((i) => (i - 1 + CARDS.length) % CARDS.length)
            }
          >
            ←
          </button>
          <div className="mae-carousel-dots" role="tablist">
            {CARDS.map((c, i) => (
              <button
                key={c.title}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Show ${c.title}`}
                className={i === active ? "is-active" : ""}
                onClick={() => setActive(i)}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Next Mae card"
            onClick={() => setActive((i) => (i + 1) % CARDS.length)}
          >
            →
          </button>
        </div>
      </div>
    </aside>
  );
}
