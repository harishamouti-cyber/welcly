"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// The ~150KB three/R3F bundle is a lazy chunk, and the scene mounts only when
// the section is near the viewport (and unmounts when it leaves) — so it never
// touches first paint, mobile, reduced-motion, or burns GPU while off screen.
const WebglScene = dynamic(() => import("./webgl-scene"), { ssr: false });

export function WebglHero() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [allowed, setAllowed] = useState(false); // desktop + no reduced motion
  const [near, setNear] = useState(false); // within ~1.5 viewports

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        "(min-width: 701px) and (prefers-reduced-motion: no-preference)",
        () => {
          setAllowed(true);
          const pin = root.current!.querySelector<HTMLElement>(".webgl-pin")!;
          const st = ScrollTrigger.create({
            trigger: pin,
            start: "top top",
            end: "+=180%",
            pin: true,
            scrub: 1,
            onUpdate: (self) => {
              progress.current = self.progress;
            },
          });
          const io = new IntersectionObserver(
            ([entry]) => setNear(entry.isIntersecting),
            { rootMargin: "150% 0px" },
          );
          io.observe(root.current!);
          return () => {
            st.kill();
            io.disconnect();
            setAllowed(false);
            setNear(false);
          };
        },
      );
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section
      className="webgl"
      ref={root}
      aria-label="Your clerk steps up to the counter (visual)"
    >
      <div className="webgl-pin">
        <div className="webgl-canvas" aria-hidden="true">
          {allowed && near ? (
            <WebglScene progress={progress} />
          ) : (
            <div className="webgl-fallback" aria-hidden="true">
              <span className="webgl-fallback-bubble" />
              <span className="webgl-fallback-top" />
              <span className="webgl-fallback-front" />
            </div>
          )}
        </div>
        <div className="webgl-copy">
          <p className="small muted">Open for questions</p>
          <h2>
            Open the counter.
            <br />
            Someone’s there.
          </h2>
          <p>Scroll, and your clerk steps up to answer.</p>
        </div>
      </div>
    </section>
  );
}
