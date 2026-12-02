"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LogoMark } from "@/components/brand";
import "./counter-demo.css";

type Ask = {
  id: string;
  label: string;
  question: string;
  /** id of the sentence on the sample page that answers it; null = the page is silent. */
  source: string | null;
  answer: string;
};

const ASKS: Ask[] = [
  {
    id: "canada",
    label: "Ship to Canada?",
    question: "Do you ship to Canada?",
    source: "s-canada",
    answer: "Yes. Canada is £12 and takes 7 to 10 working days.",
  },
  {
    id: "sunday",
    label: "Open on Sunday?",
    question: "Are you open on Sunday?",
    source: "s-sunday",
    answer: "Yes, Sunday 9 to 4 at the Bridge Street shop.",
  },
  {
    id: "gift",
    label: "Gift cards?",
    question: "Do you sell gift cards?",
    source: null,
    answer:
      "I don’t know. Gift cards aren’t on Northbank’s pages, so I won’t guess. Leave your email and they’ll reply.",
  },
];

/**
 * The first thing a visitor sees: a real-looking shop page with the Welcly chatbot on it.
 * Pick a question and watch the chatbot find the exact sentence on the page, then answer from it.
 * One question has no sentence, so the chatbot says it doesn't know.
 * Reduced motion: every step happens instantly.
 */
export function CounterDemo() {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [ask, setAsk] = useState<Ask>(ASKS[0]);
  const [step, setStep] = useState<"idle" | "asked" | "reading" | "answered">(
    "idle",
  );

  const play = useCallback((next: Ask) => {
    const el = root.current;
    if (!el) return;
    tl.current?.kill();
    setAsk(next);
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) {
      setStep("answered");
      return;
    }
    setStep("asked");
    const t = gsap.timeline();
    t.call(() => setStep("reading"), undefined, 0.55);
    t.call(() => setStep("answered"), undefined, 1.5);
    tl.current = t;
  }, []);

  // Ask the first question once the demo scrolls into view (or straight away under reduced motion).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          window.setTimeout(() => play(ASKS[0]), 500);
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      tl.current?.kill();
    };
  }, [play]);

  // Bring in each new message (transform + opacity). The page highlight is a CSS sweep.
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const fresh = el.querySelector<HTMLElement>(`[data-step="${step}"]`);
    if (fresh) {
      gsap.fromTo(
        fresh,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
      );
    }
  }, [step]);

  const lit = step === "answered" ? ask.source : null;
  const pageSentence = (id: string, text: string) => (
    <span id={id} className={`cd-s${lit === id ? " is-lit" : ""}`}>
      {text}
    </span>
  );

  return (
    <div className="cd" ref={root}>
      <div className="cd-window" aria-hidden="true">
        <div className="cd-bar">
          <span className="cd-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="cd-url">northbank.coffee/help</span>
        </div>
        <div className="cd-page">
          <p className="cd-shop">Northbank Coffee</p>
          <h3 className="cd-title">Shipping, hours and help</h3>
          <p>
            We roast on Mondays and ship whole beans or ground coffee in
            recyclable bags.{" "}
            {pageSentence(
              "s-canada",
              "Canada is £12 and takes 7 to 10 working days.",
            )}{" "}
            UK orders over £30 ship free.
          </p>
          <p>
            Our Bridge Street shop is open Monday to Saturday, 7 to 6.{" "}
            {pageSentence("s-sunday", "On Sunday we open 9 to 4.")} We close on
            bank holidays.
          </p>
          <p>
            Returns: unopened bags within 30 days. Subscriptions can be paused
            from your account page at any time.
          </p>
        </div>
      </div>

      <div
        className="cd-chat"
        role="region"
        aria-label="Sample chat with a shop's Welcly chatbot"
      >
        <div className="cd-chat-head">
          <LogoMark size={22} />
          <span>Mae</span>
          <span className="cd-chat-sub">answers from northbank.coffee</span>
        </div>
        <div className="cd-log" aria-live="polite">
          {step !== "idle" && (
            <p className="cd-msg is-visitor" data-step="asked">
              {ask.question}
            </p>
          )}
          {step === "reading" && (
            <p className="cd-status" data-step="reading">
              Reading Shipping, hours and help
            </p>
          )}
          {step === "answered" && (
            <div className="cd-msg is-mae" data-step="answered">
              <p>{ask.answer}</p>
              {ask.source ? (
                <p className="cd-src">
                  From the page: Shipping, hours and help
                </p>
              ) : (
                <p className="cd-email">
                  <span>you@email.com</span>
                  <span className="cd-email-btn">Send</span>
                </p>
              )}
            </div>
          )}
        </div>
        <div
          className="cd-asks"
          role="group"
          aria-label="Ask the sample chatbot"
        >
          {ASKS.map((a) => (
            <button
              key={a.id}
              type="button"
              className="cd-ask"
              aria-pressed={ask.id === a.id && step !== "idle"}
              onClick={() => play(a)}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
