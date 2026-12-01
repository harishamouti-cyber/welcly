"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LogoMark } from "@/components/brand";

gsap.registerPlugin(ScrollTrigger);

/**
 * The opening film. A real street at night plays behind the headline. As the visitor scrolls,
 * the camera pushes in (scale + drift), the headline lifts away and a chat window comes into
 * focus, answering a visitor at 11:04 pm from the shop's own page. Same idea as a start frame
 * and an end frame with the motion in between, driven by scroll.
 * Reduced motion: no pin, no push-in, the poster frame and everything already in place.
 */
export function FilmHero() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const video = el.querySelector<HTMLVideoElement>(".fh-video");
    const mm = gsap.matchMedia();

    mm.add(
      {
        desktop:
          "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        mobile:
          "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
        reduce: "(prefers-reduced-motion: reduce)",
      },
      (ctx) => {
        const { mobile, reduce } = ctx.conditions as Record<string, boolean>;
        if (reduce) {
          el.classList.add("is-still");
          video?.pause();
          return;
        }
        el.classList.remove("is-still");
        if (video) {
          // Load the lighter file on phones; play only while the film is on screen.
          const want = mobile ? video.dataset.small : video.dataset.large;
          if (want && !video.src.endsWith(want)) video.src = want;
          void video.play().catch(() => {});
        }
        const io = new IntersectionObserver(([e]) => {
          if (!video) return;
          if (e.isIntersecting) void video.play().catch(() => {});
          else video.pause();
        });
        io.observe(el);

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: mobile ? "+=110%" : "+=160%",
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
        tl.fromTo(
          ".fh-frame",
          { scale: 1.06, xPercent: 0, yPercent: 0 },
          { scale: 1.42, xPercent: 6, yPercent: -2, duration: 1 },
          0,
        )
          .fromTo(
            ".fh-dim",
            { opacity: 0 },
            { opacity: 0.72, duration: 0.6 },
            0.25,
          )
          .to(".fh-copy", { yPercent: -18, opacity: 0, duration: 0.4 }, 0.12)
          .fromTo(
            ".fh-chat",
            { y: 96, opacity: 0, scale: 0.94 },
            { y: 0, opacity: 1, scale: 1, duration: 0.4, ease: "power3.out" },
            0.42,
          )
          .fromTo(
            ".fh-chat [data-beat]",
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              stagger: 0.12,
              duration: 0.18,
              ease: "power3.out",
            },
            0.62,
          );

        // Entrance on load: headline lines rise from a mask.
        gsap.fromTo(
          ".fh-line > span",
          { yPercent: 110 },
          {
            yPercent: 0,
            duration: 1.1,
            ease: "expo.out",
            stagger: 0.09,
            delay: 0.15,
          },
        );
        gsap.fromTo(
          ".fh-sub, .fh-cta",
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: "expo.out",
            delay: 0.55,
            stagger: 0.08,
          },
        );

        return () => io.disconnect();
      },
    );
    return () => mm.revert();
  }, []);

  return (
    <section className="fh is-still" ref={root} aria-labelledby="fh-title">
      <div className="fh-frame" aria-hidden="true">
        <video
          className="fh-video"
          poster="/film/street-poster.jpg"
          data-large="/film/street-1920.mp4"
          data-small="/film/street-854.mp4"
          muted
          loop
          playsInline
          preload="none"
        />
      </div>
      <div className="fh-shade" aria-hidden="true" />
      <div className="fh-dim" aria-hidden="true" />

      <div className="fh-copy">
        <h1 id="fh-title">
          <span className="fh-line">
            <span>Your shop closes at six.</span>
          </span>
          <span className="fh-line">
            <span>Your website doesn’t.</span>
          </span>
        </h1>
        <p className="fh-sub">
          Welcly answers your visitors from your own pages, at any hour, with
          the page it came from. When the page doesn’t say, it says “I don’t
          know” and takes an email.
        </p>
        <div className="fh-cta">
          <a className="fh-btn" href="#start">
            Paste your website
          </a>
          <a className="fh-link" href="#try">
            Try a sample shop
          </a>
        </div>
      </div>

      <div
        className="fh-chat"
        role="img"
        aria-label="A visitor asks at 11:04 pm whether the shop is open on Sunday; the chatbot answers from the shop's hours page."
      >
        <div className="fh-chat-head">
          <LogoMark size={22} />
          <span>Northbank Coffee</span>
          <span className="fh-time">11:04 pm</span>
        </div>
        <p className="fh-msg is-visitor" data-beat>
          Are you open on Sunday?
        </p>
        <div className="fh-msg is-bot" data-beat>
          <p>Yes, Sunday 9 to 4 at the Bridge Street shop.</p>
          <p className="fh-src">From the page: Hours and help</p>
        </div>
        <p className="fh-msg is-visitor" data-beat>
          Do you sell gift cards?
        </p>
        <div className="fh-msg is-bot" data-beat>
          <p>
            I don’t know. Gift cards aren’t on Northbank’s pages, so I won’t
            guess. Leave your email and they’ll reply in the morning.
          </p>
        </div>
      </div>
    </section>
  );
}
