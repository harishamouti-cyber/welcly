"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Apple-style scroll choreography for the homepage (transform and opacity only):
 * the hero phone settles as you scroll, the manifesto lights up word by word while pinned,
 * "I don't know." grows to fill the screen, and the laptop opens up to full size.
 * Reduced motion: everything is shown at its final state, nothing pins.
 */
export function AppleMotion() {
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      {
        desktop:
          "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        mobile:
          "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const { mobile } = ctx.conditions as Record<string, boolean>;

        // 1. Hero phone: starts large and low, settles into place.
        gsap.fromTo(
          ".ap-hero-phone",
          { scale: mobile ? 1 : 1.12, yPercent: mobile ? 4 : 10 },
          {
            scale: mobile ? 0.94 : 0.9,
            yPercent: 0,
            ease: "none",
            scrollTrigger: {
              trigger: ".ap-hero",
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );

        // 2. Manifesto: words light up in reading order while the section is pinned.
        const words = gsap.utils.toArray<HTMLElement>(".ap-words .w");
        if (words.length) {
          gsap.fromTo(
            words,
            { opacity: 0.16 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.1,
              scrollTrigger: {
                trigger: ".ap-read",
                start: "top top",
                end: mobile ? "+=120%" : "+=160%",
                pin: true,
                scrub: 0.5,
                anticipatePin: 1,
              },
            },
          );
        }

        // 3. "I don't know." grows from small to full screen.
        gsap.fromTo(
          ".ap-idk-word",
          { scale: 0.42, opacity: 0.3 },
          {
            scale: 1,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: ".ap-idk",
              start: "top top",
              end: "+=90%",
              pin: true,
              scrub: 0.5,
              anticipatePin: 1,
            },
          },
        );

        // 4. Laptop: opens up to full size as it arrives.
        gsap.fromTo(
          ".ap-laptop",
          { scale: 0.82, yPercent: 6 },
          {
            scale: 1,
            yPercent: 0,
            ease: "none",
            scrollTrigger: {
              trigger: ".ap-studio",
              start: "top 80%",
              end: "top 10%",
              scrub: 0.6,
            },
          },
        );
      },
    );
    return () => mm.revert();
  }, []);
  return null;
}
