"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { Mark, Arrow } from "./brand";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// The signature moment (design v2, section 1.2): the shop's own pages fan out
// as paper sheets, a question arrives, one sentence lights up, lifts off the
// paper and becomes the answer. Sheets are real DOM in CSS 3D, so the text is
// selectable and readable. The markup below is the finished end-state; motion
// hides it first, so reduced-motion and small screens read it as-is.
const QUOTE = "We ship across the United Kingdom and to Canada.";
const sheets = [
  {
    title: "Returns",
    lines: [
      "Unused items can be returned within 30 days of delivery.",
      "Email the shop before returning an item.",
      "Original shipping fees are not refundable.",
    ],
  },
  {
    title: "FAQ",
    lines: [
      "Are your mugs dishwasher safe?",
      "Our stoneware mugs are dishwasher safe.",
      "Each piece is made by hand, so small variations are part of its character.",
    ],
  },
  {
    title: "Shipping",
    lines: [
      QUOTE,
      "UK delivery costs £4.50 and is free on orders over £60.",
      "Delivery to Canada costs £12 and usually takes 7 to 10 working days.",
    ],
  },
  {
    title: "About",
    lines: [
      "The Stillroom is an independent shop for everyday objects.",
      "We carry hand-thrown ceramics, linen tableware and useful things made slowly.",
    ],
  },
  {
    title: "Visit",
    lines: [
      "Open Tuesday to Saturday, 10am to 6pm.",
      "Closed on Sunday and Monday.",
      "Dogs are welcome in the shop.",
    ],
  },
];
const SHIP = 2;

export function PagesStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
        () => {
          const el = root.current!;
          const q = <T extends Element>(s: string) => el.querySelector<T>(s)!;
          const pin = q<HTMLElement>(".ps-pin");
          const stage = q<HTMLElement>(".ps-stage");
          const area = q<HTMLElement>(".ps-sheets");
          const all = gsap.utils.toArray<HTMLElement>(".ps-sheet", el);
          const ship = all[SHIP];
          const others = all.filter((_, i) => i !== SHIP);
          const hl = q<HTMLElement>(".ps-hl");
          const sweep = q<HTMLElement>(".ps-sweep");
          const fly = q<HTMLElement>(".ps-fly");
          const slot = q<HTMLElement>(".ps-slot");
          const moss = q<HTMLElement>(".ps-moss");
          const q1 = q<HTMLElement>(".ps-q1");
          const answer = q<HTMLElement>(".ps-answer");
          const q2 = q<HTMLElement>(".ps-q2");
          const decline = q<HTMLElement>(".ps-decline");
          const card = q<HTMLElement>(".ps-card");

          const gap = () => Math.min(132, (area.offsetWidth - 320) / 4);
          const fan = {
            x: (i: number) => (i - 2) * gap(),
            y: (i: number) => Math.abs(i - 2) * 18,
            rotation: (i: number) => (i - 2) * 5,
            rotationY: (i: number) => (i - 2) * -9,
          };

          // Starting pose: a neat stack, everything else hidden.
          gsap.set(all, {
            x: 0,
            y: (i: number) => -i * 3,
            rotation: (i: number) => (i - 2) * 1.2,
            rotationY: 0,
            scale: 1,
          });
          gsap.set(hl, { "--hl": 0 });
          gsap.set([q1, q2, decline], { opacity: 0, y: 12 });
          gsap.set(answer, { opacity: 0 });
          gsap.set(card, { opacity: 0, xPercent: -10 });
          gsap.set([fly, sweep, moss], { opacity: 0 });

          const lift = { t: 0 };
          let dx = 0,
            dy = 0;
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: pin,
              start: "top top",
              end: "+=400%",
              pin,
              scrub: 1,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });
          const runSweep = (at: string) =>
            tl
              .fromTo(
                sweep,
                { xPercent: -120, opacity: 0.75 },
                { xPercent: 440, opacity: 0.75, duration: 1.4 },
                at,
              )
              .set(sweep, { opacity: 0 });

          // S1 the sheets arrive
          tl.to(moss, { opacity: 1, duration: 1 }, 0).from(
            all,
            { y: -90, opacity: 0, rotationX: 24, duration: 1, stagger: 0.08 },
            0,
          );
          // S2 they fan out
          tl.to(all, { ...fan, duration: 1.6, stagger: 0.05 });
          // S3 a visitor asks
          tl.to(q1, { opacity: 1, y: 0, duration: 0.8 });
          // S4 the clerk looks; the wrong pages dim
          runSweep(">");
          tl.to(others, { "--dim": 0.62, duration: 0.8 }, "<0.5");
          // S5 the right page comes forward and the sentence is found
          tl.set(ship, { zIndex: 6 })
            .to(ship, {
              x: 0,
              y: -12,
              rotation: 0,
              rotationY: 0,
              scale: 1.28,
              duration: 1.2,
            })
            .to(hl, { "--hl": 1, duration: 0.8 });
          // S6 the sentence lifts off the paper and lands as the answer
          tl.addLabel("lift")
            .set(fly, { opacity: 1 })
            .to(lift, {
              t: 1,
              duration: 1.6,
              onUpdate: () => gsap.set(fly, { x: dx * lift.t, y: dy * lift.t }),
            })
            .to(answer, { opacity: 1, duration: 0.5 }, "-=0.4")
            .set(fly, { opacity: 0 })
            .to(ship, {
              x: () => fan.x(SHIP),
              y: () => fan.y(SHIP),
              rotation: 0,
              rotationY: 0,
              scale: 1,
              duration: 1,
            })
            .to(others, { "--dim": 0, duration: 0.6 }, "<")
            .set(ship, { zIndex: 3 });
          // S7 a question the pages cannot answer
          tl.to(q2, { opacity: 1, y: 0, duration: 0.8 });
          runSweep(">");
          tl.to(all, { "--dim": 0.62, duration: 0.8 }, "<0.5")
            .to(decline, { opacity: 1, y: 0, duration: 0.8 })
            .to(card, { opacity: 1, xPercent: 0, duration: 1 })
            .to(moss, { opacity: 0, duration: 1 }, ">0.3");

          // Measure where the sentence sits when the page is forward, and
          // where the answer will be, by posing the timeline at that moment.
          const measure = () => {
            const now = tl.progress();
            tl.progress(tl.labels.lift / tl.duration());
            gsap.set(fly, { x: 0, y: 0 });
            const s = stage.getBoundingClientRect();
            const a = hl.getBoundingClientRect();
            const b = slot.getBoundingClientRect();
            fly.style.left = `${a.left - s.left}px`;
            fly.style.top = `${a.top - s.top}px`;
            fly.style.width = `${a.width}px`;
            dx = b.left - a.left;
            dy = b.top - a.top;
            tl.progress(now);
          };
          ScrollTrigger.addEventListener("refresh", measure);
          measure();
          // Web fonts change the layout above; re-measure once they land.
          document.fonts.ready.then(() => ScrollTrigger.refresh());
          return () => ScrollTrigger.removeEventListener("refresh", measure);
        },
      );
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section
      className="pages-story wrap"
      id="try-it"
      aria-labelledby="ps-heading"
      ref={root}
    >
      <div className="ps-moss" aria-hidden="true" />
      <div className="ps-intro">
        <p className="small muted">
          <span className="status-dot" />
          Watch it work
        </p>
        <h2 id="ps-heading">
          Your pages already
          <br />
          hold the answers.
        </h2>
        <p>
          Welcly reads what you wrote, finds the sentence that answers, and
          hands it to your visitor with the page it came from.
        </p>
      </div>

      <div className="ps-pin">
        <div className="ps-stage">
          <div className="ps-sheets">
            <span className="ps-sweep" aria-hidden="true" />
            {sheets.map((sheet, i) => (
              <article
                className="ps-sheet"
                key={sheet.title}
                style={{ "--i": i - 2, "--lift": Math.abs(i - 2) } as React.CSSProperties}
              >
                <p className="ps-sheet-url">stillroom.example</p>
                <h3>{sheet.title}</h3>
                {sheet.lines.map((line) => (
                  <p key={line}>
                    {line === QUOTE ? <span className="ps-hl">{line}</span> : line}
                  </p>
                ))}
              </article>
            ))}
          </div>

          <span className="ps-fly" aria-hidden="true">
            {QUOTE}
          </span>

          <div className="ps-side">
            <div className="ps-chat">
              <div className="ps-chat-head">
                <span className="ps-avatar">
                  <Mark inverse />
                </span>
                <div>
                  <h3>The Stillroom</h3>
                  <p>
                    <span className="status-dot" /> Your shop clerk
                  </p>
                </div>
              </div>
              <div className="ps-log">
                <p className="ps-msg clerk">
                  Hello, welcome to The Stillroom. What can I help you find?
                </p>
                <p className="ps-msg visitor ps-q1">Do you ship to Canada?</p>
                <div className="ps-msg clerk ps-answer">
                  <span className="ps-slot">{QUOTE}</span>
                  <span className="ps-cite">Shipping · stillroom.example</span>
                </div>
                <p className="ps-msg visitor ps-q2">
                  Can you engrave a mug?
                </p>
                <p className="ps-msg clerk ps-decline">
                  I don’t know from the shop’s pages. Leave your email and the
                  shop can follow up.
                </p>
              </div>
            </div>
            <div className="ps-card">
              <p className="ps-card-label">To the owner</p>
              <p>“Can you engrave a mug?”</p>
              <p className="ps-card-meta">visitor@example.com · just now</p>
            </div>
          </div>
        </div>
      </div>

      <div className="ps-foot">
        <p>
          If the sentence is not on your pages, it is not in the answer.
        </p>
        <Link href="/example" className="text-link">
          Ask it yourself
          <Arrow diagonal />
        </Link>
      </div>
    </section>
  );
}
