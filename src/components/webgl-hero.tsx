"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// Loaded only in the browser, and only after the gate below enables it — so
// the ~150KB three/R3F bundle never touches first paint or mobile/reduced.
const WebglScene = dynamic(() => import("./webgl-scene"), { ssr: false });

export function WebglHero() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [enabled, setEnabled] = useState(false);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        "(min-width: 701px) and (prefers-reduced-motion: no-preference)",
        () => {
          setEnabled(true);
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
          return () => {
            st.kill();
            setEnabled(false);
          };
        },
      );
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section className="webgl" ref={root} aria-label="A counter that docks (visual demo)">
      <div className="webgl-pin">
        <div className="webgl-canvas" aria-hidden="true">
          {enabled ? <WebglScene progress={progress} /> : <div className="webgl-fallback" />}
        </div>
        <div className="webgl-copy">
          <p className="small muted">Spike · WebGL</p>
          <h2>
            A counter that
            <br />
            settles into place.
          </h2>
          <p>Scroll to watch it dock. Three.js, scrubbed to your scroll.</p>
        </div>
      </div>
    </section>
  );
}
