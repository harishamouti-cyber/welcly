"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// Four chapters, one pinned 3D stage (desktop with motion only). Phones and
// reduced motion get the same story as four flat stills; on desktop the
// stills stay in the DOM, visually hidden, as the screen-reader version.
const ChapterScene = dynamic(() => import("./chapter-scene"), { ssr: false });
const QUOTE = "We ship across the United Kingdom and to Canada.";
const MEDIA = "(min-width: 901px) and (prefers-reduced-motion: no-preference)";

const chapters = [
  {
    n: "I",
    name: "Ask",
    line: "A customer asks.",
    sub: "Day or night, on any page of your site, in their own words.",
  },
  {
    n: "II",
    name: "Read",
    line: "Welcly reads your pages.",
    sub: "Only the website you pasted. It finds the sentence that answers.",
  },
  {
    n: "III",
    name: "Answer",
    line: "Your own words answer.",
    sub: "Quoted from your page, with the page named. Nothing made up.",
  },
  {
    n: "IV",
    name: "Handoff",
    line: "If it isn’t there, you hear about it.",
    sub: "It says “I don’t know”, takes an email, and puts the question in front of you.",
  },
];

function PhoneStill({ children }: { children: React.ReactNode }) {
  return (
    <div className="ch-still-phone">
      <div className="ch-phone-head">
        <b>The Stillroom</b>
        <span>
          <span className="status-dot" /> Your shop clerk
        </span>
      </div>
      <div className="ch-still-log">{children}</div>
    </div>
  );
}

const stills = [
  <PhoneStill key="ask">
    <p className="hc-b clerk">Hello, welcome to The Stillroom. What can I help you find?</p>
    <p className="hc-b visitor">Do you ship to Canada?</p>
  </PhoneStill>,
  <div className="ch-still-page" key="read">
    <div className="ch-bar">
      <i />
      <i />
      <i />
      <span>stillroom.example/shipping</span>
    </div>
    <div className="ch-shop-body">
      <p className="ch-shop-brand">The Stillroom</p>
      <h4>Shipping</h4>
      <p>
        <span className="ch-hl">
          <span className="ch-hl-mark is-on" />
          {QUOTE}
        </span>
      </p>
      <p>UK delivery costs £4.50 and is free on orders over £60.</p>
    </div>
  </div>,
  <PhoneStill key="answer">
    <p className="hc-b visitor">Do you ship to Canada?</p>
    <div className="hc-b clerk">
      {QUOTE}
      <span className="hc-cite">Shipping · stillroom.example</span>
    </div>
  </PhoneStill>,
  <div className="ch-still-pair" key="handoff">
    <PhoneStill>
      <p className="hc-b visitor">Can you engrave a mug?</p>
      <p className="hc-b clerk">
        I don’t know from the shop’s pages. Leave your email and the shop can
        follow up.
      </p>
    </PhoneStill>
    <div className="ch-still-card">
      <p className="ch-dash-k">Needs you</p>
      <p>“Can you engrave a mug?”</p>
      <p className="hc-cite">visitor@example.com · just now</p>
    </div>
  </div>,
];

export function ChapterStory() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [near, setNear] = useState(false);
  const [staged, setStaged] = useState(false);
  const [active, setActive] = useState(0);
  const trigger = useRef<ScrollTrigger | null>(null);

  useGSAP(
    () => {
      const el = root.current!;
      const io = new IntersectionObserver(
        ([entry]) => setNear(entry.isIntersecting),
        { rootMargin: "100% 0px" },
      );
      io.observe(el);
      const media = gsap.matchMedia();
      media.add(MEDIA, () => {
        setStaged(true);
        const pin = el.querySelector<HTMLElement>(".ch-pin")!;
        const caps = gsap.utils.toArray<HTMLElement>(".ch-cap", el);
        const dots = gsap.utils.toArray<HTMLElement>(".ch-dots", el);
        gsap.set(caps, { opacity: 0, y: 24 });
        gsap.set(dots, { scaleX: 0 });
        let current = -1;
        const mark = (i: number) => {
          if (i === current) return;
          current = i;
          setActive(i);
          dots.forEach((d, j) =>
            gsap.to(d, {
              scaleX: j === i ? 1 : 0,
              duration: 0.6,
              ease: "power4.inOut",
              overwrite: true,
            }),
          );
        };
        // Timeline time runs 0–10, so time / 10 is the `p` of the spec.
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          onUpdate: () => {
            progress.current = tl.progress();
            mark(Math.min(3, Math.floor(tl.progress() * 4)));
          },
          scrollTrigger: {
            trigger: pin,
            start: "top top",
            end: "+=500%",
            pin,
            scrub: 1,
            anticipatePin: 1,
          },
        });
        caps.forEach((cap, i) => {
          tl.to(cap, { opacity: 1, y: 0, duration: 0.5 }, i * 2.5 + 0.05);
          if (i < 3) tl.to(cap, { opacity: 0, y: -24, duration: 0.4 }, i * 2.5 + 2.1);
        });
        tl.to({}, { duration: 0.01 }, 9.99);
        trigger.current = tl.scrollTrigger ?? null;
        mark(0);
        document.fonts.ready.then(() => ScrollTrigger.refresh());
        return () => {
          trigger.current = null;
          setStaged(false);
        };
      });
      return () => {
        io.disconnect();
        media.revert();
      };
    },
    { scope: root },
  );

  const jump = (i: number) => {
    const st = trigger.current;
    if (!st) return;
    window.scrollTo({ top: st.start + (st.end - st.start) * (i / 4 + 0.06) });
  };

  return (
    <section className="ch" id="story" ref={root} aria-labelledby="ch-heading">
      <div className="ch-intro wrap">
        <p className="small muted">How it works</p>
        <h2 id="ch-heading" data-heading-reveal>
          Four moments
          <br />
          at the counter.
        </h2>
      </div>

      <div className="ch-pin">
        <div className="ch-canvas" aria-hidden="true">
          {near && staged && <ChapterScene progress={progress} />}
        </div>
        <nav className="ch-index" aria-label="Chapters">
          <ol>
            {chapters.map((c, i) => (
              <li key={c.n}>
                <button
                  type="button"
                  onClick={() => jump(i)}
                  aria-current={active === i ? "step" : undefined}
                >
                  <span className="ch-num">{c.n}</span>
                  {c.name}
                  <i className="ch-dots" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="ch-caps" aria-hidden="true">
          {chapters.map((c) => (
            <div className="ch-cap" key={c.n}>
              <p className="ch-kicker">
                {c.n} — {c.name}
              </p>
              <p className="ch-line">{c.line}</p>
              <p className="ch-sub">{c.sub}</p>
            </div>
          ))}
        </div>
        <span className="ch-fly" data-ch="fly" aria-hidden="true">
          {QUOTE}
        </span>
      </div>

      <ol className="ch-stills wrap">
        {chapters.map((c, i) => (
          <li className="ch-still" key={c.n} data-reveal>
            <div>
              <p className="ch-kicker">
                {c.n} — {c.name}
              </p>
              <h3>{c.line}</h3>
              <p className="ch-sub">{c.sub}</p>
            </div>
            <div className="ch-still-art">{stills[i]}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
