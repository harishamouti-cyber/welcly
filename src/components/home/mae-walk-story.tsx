"use client";
import Image from "next/image";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Mark } from "@/components/brand";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CHAPTERS = [
  { id: "enter", n: "01", label: "Enter" },
  { id: "browser", n: "02", label: "Browser" },
  { id: "read", n: "03", label: "Read" },
  { id: "open", n: "04", label: "Open" },
  { id: "places", n: "05", label: "Places" },
] as const;

const PLACES = [
  { id: "counter", src: "/photos/boutique-clean.jpg", label: "Boutique" },
  { id: "salon", src: "/photos/salon.jpg", label: "Salon" },
  { id: "clinic", src: "/photos/clinic.jpg", label: "Clinic" },
  { id: "cafe", src: "/photos/cafe.jpg", label: "Cafe" },
] as const;

const PAGE_CARDS = ["Shipping", "Returns", "Hours", "Products"];

/** Signature scroll: Mae walks into the shop — technique from Shopify Editions, Welcly story. */
export function MaeWalkStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce), (max-width: 900px)", () => {
        el.classList.add("is-fallback");
      });

      mm.add(
        "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
        () => {
          const stage = el.querySelector(".mae-walk-stage");
          const browser = el.querySelector(".mae-walk-browser");
          const urlText = el.querySelector(".mae-walk-url-type");
          const cards = gsap.utils.toArray<HTMLElement>(".mae-walk-card");
          const doors = el.querySelectorAll(".mae-walk-door");
          const bubble = el.querySelector(".mae-walk-bubble");
          const product = el.querySelector(".mae-walk-product");
          const places = gsap.utils.toArray<HTMLElement>(".mae-walk-place");
          const headline = el.querySelector(".mae-walk-headline");
          const navItems = gsap.utils.toArray<HTMLElement>(".mae-walk-nav button");

          // Rise from the counter — never drop over the headline
          gsap.set(browser, { yPercent: 40, autoAlpha: 0, scale: 0.92 });
          gsap.set(cards, { autoAlpha: 0, y: -24, scale: 0.9 });
          gsap.set([bubble, product], { autoAlpha: 0, y: 20 });
          gsap.set(places.slice(1), { autoAlpha: 0 });
          if (urlText) urlText.textContent = "";

          const setChapter = (index: number) => {
            navItems.forEach((btn, i) => {
              btn.setAttribute("aria-current", i === index ? "true" : "false");
              btn.classList.toggle("is-active", i === index);
            });
          };

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: el,
              start: "top top",
              end: "+=4200",
              pin: true,
              scrub: 0.65,
              anticipatePin: 1,
              onUpdate: (self) => {
                const p = self.progress;
                if (p < 0.18) setChapter(0);
                else if (p < 0.36) setChapter(1);
                else if (p < 0.55) setChapter(2);
                else if (p < 0.74) setChapter(3);
                else setChapter(4);
              },
            },
          });

          // 1 — quiet shop + giant headline (then clear for the browser)
          tl.to(headline, { y: -24, ease: "none" }, 0);
          tl.to(
            headline,
            { autoAlpha: 0, y: -90, duration: 0.1, ease: "none" },
            0.16,
          );

          // 2 — browser rises onto the counter (never over the headline)
          tl.to(
            browser,
            { yPercent: 0, autoAlpha: 1, scale: 1, duration: 0.18, ease: "none" },
            0.18,
          );

          // 3 — URL types, page cards fly into the counter
          tl.to(
            {},
            {
              duration: 0.14,
              onUpdate: function () {
                const full = "https://your-shop.com";
                const n = Math.floor(this.progress() * full.length);
                if (urlText) urlText.textContent = full.slice(0, n);
              },
            },
            0.28,
          );
          cards.forEach((card, i) => {
            tl.to(
              card,
              {
                autoAlpha: 1,
                y: 110 + i * 18,
                x: -40 + i * 36,
                scale: 1,
                duration: 0.08,
                ease: "none",
              },
              0.38 + i * 0.035,
            );
          });

          // 4 — counter opens, moss tint, Mae bubble + product
          tl.call(() => stage?.classList.add("is-open", "is-tint"), [], 0.55);
          tl.to(doors[0], { xPercent: -102, duration: 0.12, ease: "none" }, 0.55);
          tl.to(doors[1], { xPercent: 102, duration: 0.12, ease: "none" }, 0.55);
          tl.to(cards, { autoAlpha: 0, duration: 0.06 }, 0.58);
          tl.to(
            [bubble, product],
            { autoAlpha: 1, y: 0, duration: 0.1, stagger: 0.04, ease: "none" },
            0.62,
          );

          // 5 — shop types swap under Mae
          places.forEach((place, i) => {
            if (i === 0) return;
            tl.to(places[i - 1], { autoAlpha: 0, duration: 0.06 }, 0.74 + (i - 1) * 0.06);
            tl.to(place, { autoAlpha: 1, duration: 0.06 }, 0.74 + (i - 1) * 0.06);
          });

          navItems.forEach((btn, i) => {
            const jump = [0, 0.2, 0.4, 0.58, 0.78][i] || 0;
            btn.addEventListener("click", () => {
              const st = tl.scrollTrigger;
              if (!st) return;
              const y = st.start + (st.end - st.start) * jump;
              window.scrollTo({ top: y, behavior: "smooth" });
            });
          });
        },
      );

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      className="mae-walk"
      ref={root}
      id="mae-walk"
      aria-label="Mae walks into the shop"
    >
      <nav className="mae-walk-nav" aria-label="Story chapters">
        {CHAPTERS.map((c) => (
          <button key={c.id} type="button" data-chapter={c.id}>
            <span>{c.n}</span>
            {c.label}
          </button>
        ))}
      </nav>

      <div className="mae-walk-stage">
        <div className="mae-walk-photo">
          {PLACES.map((p, i) => (
            <Image
              key={p.id}
              src={p.src}
              alt={`${p.label} interior`}
              fill
              sizes="100vw"
              priority={i === 0}
              className={`mae-walk-place mae-walk-place-${p.id}`}
            />
          ))}
        </div>

        <h2 className="mae-walk-headline">
          Mae walks
          <br />
          into the shop.
        </h2>

        <div className="mae-walk-browser" aria-hidden="true">
          <div className="mae-walk-chrome">
            <span />
            <span />
            <span />
            <em className="mae-walk-url-type" />
          </div>
          <div className="mae-walk-browser-body" />
          {PAGE_CARDS.map((title) => (
            <div key={title} className="mae-walk-card">
              {title}
            </div>
          ))}
        </div>

        <div className="mae-walk-counter" aria-hidden="true">
          <div className="mae-walk-door mae-walk-door-l">
            <Mark inverse />
          </div>
          <div className="mae-walk-door mae-walk-door-r">
            <Mark inverse />
          </div>
        </div>

        <div className="mae-walk-bubble">
          <p className="small">Visitor</p>
          <p className="mae-walk-q">Do you ship to Canada?</p>
          <p className="mae-walk-a">
            <strong>Mae</strong> — Yes. We ship across the United Kingdom and to
            Canada. Delivery usually takes 7 to 10 working days.
          </p>
        </div>

        <aside className="mae-walk-product">
          <p className="small">From your catalog</p>
          <p className="mae-walk-product-title">Stoneware mug</p>
          <p>$28.00 · Speckled · 350ml</p>
        </aside>
      </div>

      {/* Mobile / reduced-motion fallback */}
      <div className="mae-walk-fallback wrap">
        <p className="small muted">How Mae arrives</p>
        <ol>
          <li>A quiet shop counter.</li>
          <li>Your site opens in a browser on that counter.</li>
          <li>Mae reads the public pages.</li>
          <li>The counter opens — moss tint, grounded answers.</li>
          <li>Boutique, salon, clinic, cafe — Mae stays.</li>
        </ol>
      </div>
    </section>
  );
}
