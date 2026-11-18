"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const URL_TEXT = "maple-and-moss.com";
const PAGES = [
  ["Home", "/"],
  ["Shipping and delivery", "/shipping"],
  ["Opening hours", "/hours"],
  ["Returns", "/returns"],
  ["Stoneware mug", "/products/mug"],
  ["Book a fitting", "/book"],
];

const CHAPTERS = [
  {
    n: "01",
    title: "Paste the site.",
    body: "One field. No forms to fill, no answers to write. Welcly only fetches public pages on the host you paste.",
  },
  {
    n: "02",
    title: "Mae reads every page.",
    body: "Shipping, hours, returns, products. She keeps the words, so every answer can point back to the page it came from.",
  },
  {
    n: "03",
    title: "She goes live and answers.",
    body: "One script tag or an iframe. Visitors get your words, product cards with prices, and an honest “I don’t know” when the page is silent.",
  },
  {
    n: "04",
    title: "Leads and bookings come in.",
    body: "An email when she should not guess, a visit booked in your open slots, and the questions she missed — all in a calm inbox.",
  },
];

export function ProductStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
        () => {
          const q = gsap.utils.selector(root);
          const copies = q(".aw-story-copy");
          const panels = q(".aw-story-panel");
          const dots = q(".aw-story-index li");
          gsap.set([...copies.slice(1), ...panels.slice(1)], { autoAlpha: 0 });

          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: root.current,
              start: "top top",
              end: "+=3600",
              pin: ".aw-story-pin",
              scrub: 0.6,
              anticipatePin: 1,
              onUpdate: (self) => {
                const active = Math.min(3, Math.floor(self.progress * 4));
                dots.forEach((d, i) => d.classList.toggle("is-active", i === active));
              },
            },
          });

          const swap = (from: number, at: string) => {
            tl.to([copies[from], panels[from]], { autoAlpha: 0, y: -24, duration: 0.4 }, at)
              .fromTo(
                [copies[from + 1], panels[from + 1]],
                { autoAlpha: 0, y: 32 },
                { autoAlpha: 1, y: 0, duration: 0.5 },
                ">-0.15",
              );
          };

          // 01 — the URL types itself in, the button presses.
          tl.from(q(".aw-url-char"), { opacity: 0, duration: 0.05, stagger: 0.05 }, 0)
            .to(q(".aw-url-btn"), { scale: 0.94, duration: 0.15 }, ">")
            .to(q(".aw-url-btn"), { scale: 1, duration: 0.15 }, ">");
          swap(0, "+=0.3");
          // 02 — pages tick off, the bar fills.
          tl.from(q(".aw-read-row"), { opacity: 0, x: -16, duration: 0.25, stagger: 0.18 }, ">")
            .from(q(".aw-read-bar i"), { scaleX: 0, duration: 1.1 }, "<");
          swap(1, "+=0.3");
          // 03 — a visitor asks, Mae answers with a source and a product.
          tl.from(q(".aw-live .aw-msg"), { opacity: 0, y: 16, duration: 0.35, stagger: 0.45 }, ">")
            .from(q(".aw-live .aw-product"), { opacity: 0, y: 16, scale: 0.96, duration: 0.4 }, ">");
          swap(2, "+=0.3");
          // 04 — the inbox fills.
          tl.from(q(".aw-inbox-item"), { opacity: 0, y: 24, scale: 0.97, duration: 0.4, stagger: 0.35 }, ">")
            .to({}, { duration: 0.6 });
        },
      );
      mm.add(
        "(max-width: 900px) and (prefers-reduced-motion: no-preference)",
        () => {
          gsap.utils.toArray<HTMLElement>(".aw-story-chapter").forEach((el) => {
            gsap.from(el, {
              opacity: 0,
              y: 24,
              duration: 0.9,
              ease: "expo.out",
              scrollTrigger: { trigger: el, start: "top 80%", once: true },
            });
          });
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section className="aw-story" ref={root} id="how" aria-labelledby="story-title">
      <div className="aw-story-pin">
        <header className="aw-story-head">
          <p className="aw-kicker">
            <span>How it works</span>
          </p>
          <h2 id="story-title">From a link to a booked visit.</h2>
          <ol className="aw-story-index" aria-hidden="true">
            {CHAPTERS.map((c, i) => (
              <li key={c.n} className={i === 0 ? "is-active" : undefined}>
                <span>{c.n}</span>
              </li>
            ))}
          </ol>
        </header>
        <div className="aw-story-body">
          {CHAPTERS.map((c, i) => (
            <article className="aw-story-chapter" key={c.n}>
              <div className="aw-story-copy">
                <p className="aw-story-n">{c.n} / 04</p>
                <h3>{c.title}</h3>
                <p>{c.body}</p>
              </div>
              <div className="aw-story-panel" aria-hidden="true">
                {i === 0 && <PastePanel />}
                {i === 1 && <ReadPanel />}
                {i === 2 && <LivePanel />}
                {i === 3 && <InboxPanel />}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function PastePanel() {
  return (
    <div className="aw-panel aw-paste">
      <p className="aw-panel-label">Create a chatbot</p>
      <div className="aw-url">
        <span className="aw-url-proto">https://</span>
        <span className="aw-url-text">
          {URL_TEXT.split("").map((ch, i) => (
            <span className="aw-url-char" key={i}>
              {ch}
            </span>
          ))}
        </span>
        <span className="aw-url-btn">Create Mae</span>
      </div>
      <p className="aw-panel-note">Public pages only · this host only · page cap and timeouts</p>
    </div>
  );
}

function ReadPanel() {
  return (
    <div className="aw-panel aw-read">
      <div className="aw-read-top">
        <p className="aw-panel-label">Reading maple-and-moss.com</p>
        <p className="aw-read-count">6 pages</p>
      </div>
      <div className="aw-read-bar">
        <i />
      </div>
      <ul>
        {PAGES.map(([title, path]) => (
          <li className="aw-read-row" key={path}>
            <span className="aw-tick" />
            <strong>{title}</strong>
            <code>{path}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LivePanel() {
  return (
    <div className="aw-panel aw-live">
      <div className="aw-widget">
        <div className="aw-widget-head">
          <span className="aw-avatar">M</span>
          <div>
            <strong>Mae</strong>
            <span>Answers from maple-and-moss.com</span>
          </div>
        </div>
        <div className="aw-widget-body">
          <p className="aw-msg is-visitor">Do you ship to Canada?</p>
          <p className="aw-msg is-mae">
            Yes. We ship across Canada in 3–5 working days, free over $60.
            <span className="aw-source">Source · /shipping</span>
          </p>
          <div className="aw-product">
            <span className="aw-product-img" />
            <div>
              <strong>Stoneware mug</strong>
              <span>$28 · In the shop</span>
            </div>
          </div>
          <p className="aw-msg is-visitor">Do you have it in blue?</p>
          <p className="aw-msg is-mae">
            I don’t know — the site doesn’t say. Leave your email and the shop will reply.
          </p>
        </div>
      </div>
    </div>
  );
}

function InboxPanel() {
  return (
    <div className="aw-panel aw-inbox">
      <p className="aw-panel-label">Today · Maple &amp; Moss</p>
      <div className="aw-inbox-item">
        <span className="aw-pill">Lead</span>
        <strong>sam@example.com</strong>
        <span>Asked about the mug in blue</span>
      </div>
      <div className="aw-inbox-item">
        <span className="aw-pill is-accent">Booking</span>
        <strong>Thu 3:30 pm · Fitting</strong>
        <span>Priya · confirmation sent</span>
      </div>
      <div className="aw-inbox-item">
        <span className="aw-pill">Missed</span>
        <strong>“Do you do gift wrap?”</strong>
        <span>Asked 4 times · add an answer once</span>
      </div>
    </div>
  );
}
