"use client";
import { useRef, useState } from "react";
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
    quote: "Our stoneware mugs are dishwasher safe.",
  },
  { question: "Do you ship to Canada?", quote: firstQuote },
  {
    question: "What are your opening hours?",
    quote: "Our sample shop is open Tuesday to Saturday, 10am to 6pm.",
  },
];
export function LiveDemo() {
  const frame = useRef<HTMLElement>(null);
  const [source, setSource] = useState(demoPages[1]),
    [quote, setQuote] = useState(firstQuote),
    [selection, setSelection] = useState(1);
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
            The counter is open
          </p>
          <h2 id="counter-heading">Your words. A warm welcome.</h2>
        </div>
        <p>
          A fictional shop. A real, working clerk.
          <br />
          Go on, ask it something.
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
            <span>stillroom.example</span>
            <Arrow diagonal />
          </div>
          <div className="source-body">
            <div className="stillroom-brand">
              The Stillroom<span>Everyday, considered.</span>
            </div>
            <nav className="source-tabs" aria-label="Sample shop source pages">
              {demoPages.map((p, index) => (
                <button
                  key={p.id}
                  aria-pressed={source.id === p.id}
                  onClick={() => {
                    setSource(p);
                    setSelection(index);
                    setQuote(samples[index].quote);
                  }}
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
                {source.title === "The Stillroom"
                  ? "Good things. For everyday."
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
            The answer starts here.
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
        <div className="demo-chat">
          <ChatPanel
            key={selection}
            shop={publicShop(demoShop)}
            example
            initialAnswer={initial}
            initialQuestion={samples[selection].question}
            onSources={(sources) => {
              const s = sources[0];
              if (s) {
                const page = demoPages.find((p) => p.url === s.url);
                if (page) setSource(page);
                setQuote(s.quote);
              }
            }}
          />
        </div>
      </div>
      <div className="counter-bottom">
        <p>
          It only answers from your pages. If the answer is not there, it says
          so.
        </p>
        <Link href="/example">
          Open the full example
          <Arrow diagonal />
        </Link>
      </div>
    </section>
  );
}
