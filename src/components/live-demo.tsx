"use client";
import { useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Link from "next/link";
import { ChatPanel } from "./chat-panel";
import { demoShop, demoPages } from "@/lib/demo";
import { publicShop } from "@/lib/types";
import { Arrow } from "./brand";
const firstQuote = "We ship across the United Kingdom and to Canada.";
const samples = [
  {
    question: "Are your mugs dishwasher safe?",
    quote: "Our enamel mugs are dishwasher safe.",
  },
  { question: "Do you ship to Canada?", quote: firstQuote },
  {
    question: "What are your opening hours?",
    quote: "Our café is open Tuesday to Sunday, 8am to 4pm.",
  },
];
const beat = 3400;
export function LiveDemo({ hideFullLink = false }: { hideFullLink?: boolean } = {}) {
  const frame = useRef<HTMLElement>(null);
  const paused = useRef(false);
  const [hold, setHold] = useState<{
    source: (typeof demoPages)[number];
    quote: string;
  } | null>(null);
  const [selection, setSelection] = useState(1);
  const source = hold?.source ?? demoPages[selection];
  const quote = hold?.quote ?? samples[selection].quote;
  function show(index: number) {
    paused.current = true;
    setHold(null);
    setSelection(index);
  }
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setSelection((current) =>
        paused.current ? current : (current + 1) % samples.length,
      );
    }, beat);
    return () => window.clearInterval(id);
  }, []);
  const selected = demoPages[selection];
  const initial = {
    content: samples[selection].quote,
    sources: [
      {
        title: selected.title,
        url: selected.url,
        quote: samples[selection].quote,
      },
    ],
    unknown: false,
  };
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".source-page-content", {
          opacity: 0.4,
          y: 8,
          duration: 0.5,
          ease: "power3.out",
        });
        gsap.from(".demo-chat .message:last-child", {
          opacity: 0,
          y: 16,
          duration: 0.5,
          ease: "power3.out",
          delay: 0.15,
        });
      });
      return () => media.revert();
    },
    { scope: frame, dependencies: [selection], revertOnUpdate: true },
  );
  return (
    <section
      className="counter wrap"
      id="try-it"
      aria-labelledby="counter-heading"
      data-demo-frame
      ref={frame}
    >
      <div className="counter-top">
        <div>
          <p className="counter-label">
            <span className="counter-dot" />
            Live sample shop
          </p>
          <h2 id="counter-heading">Ask it. Then see the page it used.</h2>
          <p className="counter-now">{samples[selection].question}</p>
          <div className="counter-progress" aria-hidden="true">
            <span key={selection} />
          </div>
        </div>
        <p>
          A made-up café with real pages.
          <br />
          Pick a source page or type your own question.
        </p>
      </div>
      <div className="counter-grid">
        <div className="demo-source">
          <div className="source-browser">
            <span aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>northbank.example</span>
            <Arrow diagonal />
          </div>
          <div className="source-body">
            <div className="stillroom-brand">
              Northbank Coffee<span>Roasted twice a week.</span>
            </div>
            <nav className="source-tabs" aria-label="Sample shop source pages">
              {demoPages.map((p, index) => (
                <button
                  key={p.id}
                  aria-pressed={source.id === p.id}
                  onClick={() => show(index)}
                >
                  {p.id === demoPages[0].id
                    ? "About"
                    : p.id === demoPages[1].id
                      ? "Shipping"
                      : "Visit"}
                </button>
              ))}
            </nav>
            <div className="source-page-content">
              <p className="source-page-label">From the shop’s website</p>
              <h3>
                {source.title === "Northbank Coffee"
                  ? "Small-batch coffee. Roasted to order."
                  : source.title}
              </h3>
              <p>
                {source.text
                  .split(/(?<=[.!?])\s+/)
                  .slice(0, 4)
                  .map((s, i) => (
                    <span
                      key={i}
                      className={quote && s.includes(quote) ? "quoted" : ""}
                    >
                      {s}{" "}
                    </span>
                  ))}
              </p>
              <Link
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                Read the whole page
                <Arrow diagonal />
              </Link>
            </div>
          </div>
          <div className="source-bottom">
            <span className="status-dot" />
            Every answer comes from a page like this.
          </div>
        </div>
        <div className="counter-connection" aria-hidden="true">
          <span />
          <svg width="32" height="24" viewBox="0 0 32 24" fill="none">
            <path
              d="M2 12h28m-7-7 7 7-7 7"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </svg>
          <span />
        </div>
        <div
          className="demo-chat"
          onPointerDown={() => {
            paused.current = true;
          }}
        >
          <ChatPanel
            key={selection}
            shop={publicShop(demoShop)}
            example
            initialAnswer={initial}
            initialQuestion={samples[selection].question}
            onSources={(sources) => {
              const s = sources[0];
              paused.current = true;
              if (!s) return;
              const page = demoPages.find((p) => p.url === s.url);
              setHold({
                source: page ?? demoPages[selection],
                quote: s.quote,
              });
            }}
          />
        </div>
      </div>
      <div className="counter-bottom">
        <p>
          It only answers from your pages. If the answer is not there, it says
          so.
        </p>
        {!hideFullLink ? (
          <Link href="/example">
            Open the full example
            <Arrow diagonal />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
