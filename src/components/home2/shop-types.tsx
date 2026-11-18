"use client";

import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";

gsap.registerPlugin(useGSAP, Flip);

type Outcome = "answer" | "book" | "lead" | "product";
const OUTCOME: Record<Outcome, string> = {
  answer: "Answered from your page",
  book: "Booked in an open slot",
  lead: "Took an email for you",
  product: "Showed the product card",
};

const TYPES = [
  {
    id: "store",
    label: "Online store",
    rows: [
      ["Do you ship to Canada?", "answer", "Yes, 3 to 5 working days, free over $60.", "/shipping"],
      ["Have you got the linen apron in sage?", "product", "Linen apron, $42, in sage and navy.", "/products/apron"],
      ["Where is my order?", "lead", "I can’t see orders. Leave your email and the shop will check.", ""],
    ],
  },
  {
    id: "salon",
    label: "Salon",
    rows: [
      ["How much is a cut and colour?", "answer", "From $95, depending on length.", "/prices"],
      ["Can I come in Saturday morning?", "book", "Saturday 10:30 is open. What name should I use?", ""],
      ["Do you do bridal trials?", "lead", "The site doesn’t say. Want the salon to email you?", ""],
    ],
  },
  {
    id: "clinic",
    label: "Clinic",
    rows: [
      ["Do I need a referral?", "answer", "No referral needed for physiotherapy.", "/faq"],
      ["Is there parking?", "answer", "Free parking behind the building, entrance on the side street.", "/visit"],
      ["Can I book a first assessment?", "book", "Tuesday 9:00 or Wednesday 4:15 are open.", ""],
    ],
  },
  {
    id: "studio",
    label: "Studio",
    rows: [
      ["Is the Thursday class good for beginners?", "answer", "Yes, Thursday Slow Flow is for all levels.", "/timetable"],
      ["Do you rent mats?", "answer", "Mats are free to borrow.", "/faq"],
      ["Do you run private sessions?", "lead", "I don’t know. I can pass your email to the studio.", ""],
    ],
  },
  {
    id: "cafe",
    label: "Café or bakery",
    rows: [
      ["Are you open on Monday?", "answer", "Closed Mondays. Tuesday to Sunday, 8 to 4.", "/hours"],
      ["Do you make gluten-free cakes?", "answer", "Yes, order 48 hours ahead.", "/cakes"],
      ["Can I order a cake for Friday?", "lead", "Leave your email and the bakery will confirm.", ""],
    ],
  },
] as const;

export function ShopTypes() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<(typeof TYPES)[number]["id"]>("store");
  const state = useRef<Flip.FlipState | null>(null);

  useGSAP(
    () => {
      if (!state.current) return;
      Flip.from(state.current, { targets: root.current?.querySelectorAll("[data-flip]"), duration: 0.5, ease: "power3.out" });
      gsap.from(".qa-row", { opacity: 0, y: 8, duration: 0.5, stagger: 0.06, ease: "power3.out" });
      state.current = null;
    },
    { scope: root, dependencies: [active] },
  );

  const current = TYPES.find((t) => t.id === active)!;
  return (
    <div className="qa" ref={root}>
      <div className="seg" role="tablist" aria-label="Kind of business">
        {TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`qa-tab-${t.id}`}
            aria-selected={active === t.id}
            aria-controls="qa-panel"
            onClick={() => {
              if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
                state.current = Flip.getState(root.current!.querySelectorAll("[data-flip]"));
              setActive(t.id);
            }}
          >
            {active === t.id && <span className="seg-pill" data-flip data-flip-id="qa-pill" />}
            <span className="seg-label">{t.label}</span>
          </button>
        ))}
      </div>
      <ul className="qa-list" id="qa-panel" role="tabpanel" aria-labelledby={`qa-tab-${active}`}>
        {current.rows.map(([q, kind, a, src]) => (
          <li className="qa-row" key={q}>
            <p className="qa-q">{q}</p>
            <div className="qa-a">
              <span className={`qa-tag is-${kind}`}>{OUTCOME[kind as Outcome]}</span>
              <p>{a}</p>
              {src && <span className="qa-src">Source: {src}</span>}
            </div>
          </li>
        ))}
      </ul>
      <p className="qa-note">Example questions and answers. Your chatbot answers from your own pages.</p>
    </div>
  );
}
