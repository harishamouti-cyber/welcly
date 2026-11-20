"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand";
import type { HubLayout } from "./hub-canvas";

const HubCanvas = dynamic(() => import("./hub-canvas").then((m) => m.HubCanvas), { ssr: false });

/**
 * A 3D Welcly hub that only exists while it is on screen: the WebGL context is created when the
 * slot nears the viewport and destroyed when it leaves, so the page never holds more than a couple.
 * Reduced motion or no WebGL: the flat mark instead.
 */
export function Hub3D({
  layout = "single",
  dark = false,
  className = "",
}: {
  layout?: HubLayout;
  dark?: boolean;
  className?: string;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [can, setCan] = useState<boolean | null>(null);

  useEffect(() => {
    const ok =
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !window.matchMedia("(max-width: 767px), (pointer: coarse)").matches &&
      !!document.createElement("canvas").getContext("webgl2");
    const id = window.setTimeout(() => setCan(ok), 0);
    const el = slot.current;
    if (!el || !ok) return () => window.clearTimeout(id);
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    return () => {
      window.clearTimeout(id);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={slot} className={`hub3d ${className}`} data-layout={layout} aria-hidden="true">
      {can && near ? (
        <HubCanvas layout={layout} dark={dark} />
      ) : can === false ? (
        <div className="hub3d-flat">
          {(layout === "trio" ? [0, 1, 2] : [0]).map((i) => (
            <LogoMark key={i} size={layout === "trio" ? 64 : 120} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
