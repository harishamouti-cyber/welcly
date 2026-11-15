"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// The 3D bundle is a lazy chunk, mounted only while this section is near the
// viewport. Desktop gets the pinned, scroll-driven scene; small screens and
// reduced motion get the same bell, held still in its "answered" pose.
const BellScene = dynamic(() => import("./bell-scene"), { ssr: false });

export function BellHero() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [near, setNear] = useState(false);
  const [scrub, setScrub] = useState(false);

  useGSAP(
    () => {
      const el = root.current!;
      const io = new IntersectionObserver(
        ([entry]) => setNear(entry.isIntersecting),
        { rootMargin: "120% 0px" },
      );
      io.observe(el);
      const media = gsap.matchMedia();
      media.add(
        "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
        () => {
          setScrub(true);
          const pin = el.querySelector<HTMLElement>(".bell-pin")!;
          const caps = gsap.utils.toArray<HTMLElement>(".bell-cap", el);
          const ask = el.querySelector<HTMLElement>(".bell-ask")!;
          const reply = el.querySelector<HTMLElement>(".bell-reply")!;
          gsap.set(caps, { opacity: 0, y: 24 });
          gsap.set([ask, reply], { opacity: 0, y: 16 });
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: pin,
              start: "top top",
              end: "+=320%",
              pin,
              scrub: 1,
              anticipatePin: 1,
              onUpdate: (self) => {
                progress.current = self.progress;
              },
            },
          });
          // Positions are on a 0–10 scale that matches the scene's beats.
          tl.to(caps[0], { opacity: 1, y: 0, duration: 0.8 }, 0.6)
            .to(caps[0], { opacity: 0, y: -24, duration: 0.6 }, 3.6)
            .to(caps[1], { opacity: 1, y: 0, duration: 0.8 }, 4.2)
            .to(ask, { opacity: 1, y: 0, duration: 0.6 }, 4.6)
            .to(caps[1], { opacity: 0, y: -24, duration: 0.6 }, 6.2)
            .to(caps[2], { opacity: 1, y: 0, duration: 0.8 }, 6.8)
            .to(reply, { opacity: 1, y: 0, duration: 0.7 }, 6.9)
            .to({}, { duration: 0.1 }, 9.9);
          document.fonts.ready.then(() => ScrollTrigger.refresh());
          return () => setScrub(false);
        },
      );
      return () => {
        io.disconnect();
        media.revert();
      };
    },
    { scope: root },
  );

  return (
    <section className="bell" ref={root} aria-labelledby="bell-heading">
      <div className="bell-pin">
        <div className="bell-canvas" aria-hidden="true">
          {near && <BellScene progress={progress} still={!scrub} />}
        </div>
        <div className="bell-copy wrap">
          <h2 id="bell-heading" className="sr-only">
            A service bell for your website
          </h2>
          <div className="bell-caps">
            <div className="bell-cap">
              <p className="bell-kicker">01 — The bell</p>
              <p className="bell-line">
                Every good shop
                <br />
                has one on the counter.
              </p>
              <p className="bell-sub">Now your website does too.</p>
            </div>
            <div className="bell-cap">
              <p className="bell-kicker">02 — The ring</p>
              <p className="bell-line">
                A visitor rings
                <br />
                with a question.
              </p>
              <p className="bell-sub">Day or night, while you are busy with the shop.</p>
            </div>
            <div className="bell-cap">
              <p className="bell-kicker">03 — The answer</p>
              <p className="bell-line">
                Your own words
                <br />
                answer it.
              </p>
              <p className="bell-sub">
                Quoted from your pages, with the page named. Nothing made up.
              </p>
            </div>
          </div>
          <div className="bell-talk">
            <p className="bell-ask">Do you ship to Canada?</p>
            <div className="bell-reply">
              <p>We ship across the United Kingdom and to Canada.</p>
              <span>Shipping · your-shop.com</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
