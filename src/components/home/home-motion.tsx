"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Header turns solid once the scene has passed. Everything else is in its own section. */
export function HomeMotion() {
  useGSAP(() => {
    const header = document.querySelector(".h2 .site-header");
    const room = document.querySelector(".room");
    if (!header || !room) return;
    const st = ScrollTrigger.create({
      trigger: room,
      start: "top -24px",
      onEnter: () => header.classList.add("is-solid"),
      onLeaveBack: () => header.classList.remove("is-solid"),
    });
    return () => st.kill();
  });
  return null;
}
