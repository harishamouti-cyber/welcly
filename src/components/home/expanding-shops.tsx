"use client";
import { useEffect, useState } from "react";
import Image from "next/image";

const SHOPS = [
  {
    id: "boutique",
    label: "Retail & E-commerce",
    place: "Boutique",
    src: "/photos/boutique.jpg",
    alt: "Shopper browsing garments in a boutique",
    q: "Do you ship internationally?",
    a: "Yes — we ship to the UK and Canada from the boutique.",
  },
  {
    id: "salon",
    label: "Beauty & Care",
    place: "Salon",
    src: "/photos/salon.jpg",
    alt: "Stylist working in a bright salon",
    q: "Can I book a colour consult?",
    a: "Yes. Leave a preferred time — Mae emails the salon to confirm.",
  },
  {
    id: "clinic",
    label: "Health & Wellness",
    place: "Clinic",
    src: "/photos/clinic.jpg",
    alt: "Calm clinic waiting space",
    q: "What are Saturday hours?",
    a: "Saturdays open 9–1. Mae quotes that from your hours page.",
  },
  {
    id: "cafe",
    label: "Food & Drink",
    place: "Cafe",
    src: "/photos/cafe.jpg",
    alt: "Barista at a cafe counter",
    q: "Do you have oat milk?",
    a: "Yes — oat, almond, and dairy. From your drinks menu.",
  },
  {
    id: "studio",
    label: "Maker & Studio",
    place: "Studio",
    src: "/photos/studio.jpg",
    alt: "Maker working at a studio bench",
    q: "Are custom pieces available?",
    a: "Custom orders open each season. Mae will take an email for the waitlist.",
  },
] as const;

export function ExpandingShops() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const id = window.setInterval(
      () => setActive((i) => (i + 1) % SHOPS.length),
      5000,
    );
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="expanding-shops wrap" aria-labelledby="shops-heading">
      <div className="expanding-shops-head" data-reveal>
        <p className="small muted">Across the counter</p>
        <h2 id="shops-heading">
          Mae meets people
          <br />
          where they buy.
        </h2>
      </div>
      <div className="expanding-track" role="list">
        {SHOPS.map((shop, i) => {
          const isActive = i === active;
          return (
            <button
              key={shop.id}
              type="button"
              role="listitem"
              className={`expanding-panel ${isActive ? "is-active" : ""}`}
              aria-pressed={isActive}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <div className="expanding-photo">
                <Image
                  src={shop.src}
                  alt={shop.alt}
                  fill
                  sizes="(max-width:700px) 100vw, 40vw"
                  className="expanding-img"
                  priority={i === 0}
                />
              </div>
              <span className="expanding-place">{shop.place}</span>
              {isActive && (
                <div className="expanding-bubble" aria-live="polite">
                  <p className="expanding-label">{shop.label}</p>
                  <p className="expanding-q">“{shop.q}”</p>
                  <p className="expanding-a">
                    <strong>Mae</strong> — {shop.a}
                  </p>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
