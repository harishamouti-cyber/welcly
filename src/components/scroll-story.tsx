"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { Mark, Arrow } from "./brand";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// The signature moment (motion spec section B, F05 + F09/F10).
// A pinned, scroll-scrubbed story built from DOM UI. The static markup below
// is the finished end-state, so reduced-motion users (no JS) read it as-is.
export function ScrollStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        {
          desktop: "(min-width: 701px) and (prefers-reduced-motion: no-preference)",
          mobile: "(max-width: 700px) and (prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          const stage = root.current!;
          const q = <T extends Element>(s: string) =>
            stage.querySelector<T>(s)!;
          const pin = q<HTMLElement>(".story-pin");
          const stageInner = q<HTMLElement>(".story-stage");
          const moss = q<HTMLElement>(".story-moss");
          const shop = q<HTMLElement>(".story-shop");
          const tabs = gsap.utils.toArray<HTMLElement>(".story-tab", stage);
          const highlight = q<HTMLElement>(".story-highlight");
          const question = q<HTMLElement>(".story-q");
          const answer = q<HTMLElement>(".story-answer");
          const fly = q<HTMLElement>(".story-fly");
          const anchor = q<HTMLElement>(".story-fly-anchor");
          const flySlot = q<HTMLElement>(".story-answer-slot");
          const unknown = q<HTMLElement>(".story-unknown");
          const card = q<HTMLElement>(".story-email-card");

          // Hidden initial states (transform + opacity only).
          const hide = () => {
            gsap.set(shop, { xPercent: 8, opacity: 0 });
            gsap.set(tabs, { opacity: 0.4 });
            gsap.set(question, { opacity: 0, y: 12 });
            // Opacity only: the sentence keeps its space, so the paragraph
            // never reflows and leaves no gap before the highlight lands.
            gsap.set(highlight, { opacity: 0 });
            gsap.set([answer, unknown], { opacity: 0, y: 12 });
            gsap.set(fly, { opacity: 0, x: 0, y: 0 });
            gsap.set(card, { opacity: 0, xPercent: -8 });
          };
          hide();

          // C5 (F34): the page background shifts paper -> moss behind the
          // panels. Opacity only. Driven from each branch's own scroll so the
          // pin spacer never skews it.
          gsap.set(moss, { opacity: 0 });

          if (ctx.conditions!.mobile) {
            // Mobile: no pin. Each beat reveals on scroll, once.
            const reveal = (el: Element, extra: gsap.TweenVars = {}) =>
              gsap.to(el, {
                opacity: 1,
                x: 0,
                y: 0,
                xPercent: 0,
                scaleX: 1,
                duration: 0.6,
                ease: "power3.out",
                scrollTrigger: { trigger: el, start: "top 85%", once: true },
                ...extra,
              });
            reveal(shop);
            tabs.forEach((t, i) =>
              gsap.to(t, {
                opacity: 1,
                duration: 0.4,
                delay: i * 0.08,
                scrollTrigger: { trigger: shop, start: "top 70%", once: true },
              }),
            );
            reveal(highlight);
            reveal(question);
            reveal(answer);
            reveal(unknown);
            reveal(card);
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: stage,
                  start: "top 60%",
                  end: "bottom 40%",
                  scrub: true,
                },
              })
              .to(moss, { opacity: 1, duration: 0.2 })
              .to(moss, { opacity: 1, duration: 0.6 })
              .to(moss, { opacity: 0, duration: 0.2 });
            return;
          }

          // Desktop: pin + scrub. One timeline across the pin distance.
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: pin,
              start: "top top",
              end: "+=350%",
              pin: pin,
              scrub: 1,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });

          // Manual "Flip": measure the sentence → chat-slot delta each refresh.
          // Neutralise the transforms that would otherwise skew the boxes, so
          // the delta is the real layout distance regardless of scrub progress.
          let dx = 0,
            dy = 0;
          const measure = () => {
            const shopX = gsap.getProperty(shop, "xPercent");
            const ansY = gsap.getProperty(answer, "y");
            gsap.set(shop, { xPercent: 0 });
            gsap.set(answer, { y: 0 });
            gsap.set(fly, { x: 0, y: 0 });
            // Base position is relative to the fly's offset parent (.story-stage).
            const stageBox = stageInner.getBoundingClientRect();
            const a = anchor.getBoundingClientRect();
            const b = flySlot.getBoundingClientRect();
            dx = b.left - a.left;
            dy = b.top - a.top;
            fly.style.left = `${a.left - stageBox.left}px`;
            fly.style.top = `${a.top - stageBox.top}px`;
            fly.style.width = `${a.width}px`;
            gsap.set(shop, { xPercent: shopX });
            gsap.set(answer, { y: ansY });
          };
          ScrollTrigger.addEventListener("refreshInit", measure);
          measure();

          // C5: moss fades in with B1 and back out after the last beat.
          tl.to(moss, { opacity: 1, duration: 1 }, 0);
          // B1 shop slides in
          tl.to(shop, { xPercent: 0, opacity: 1, duration: 1.4 }, 0);
          // B2 clerk reads the pages — tabs light in sequence
          tl.to(tabs, { opacity: 1, duration: 0.6, stagger: 0.6 }, ">");
          // B3 visitor asks
          tl.to(question, { opacity: 1, y: 0, duration: 1 }, ">");
          // B4 matching sentence highlights
          tl.to(highlight, { opacity: 1, duration: 1 }, ">");
          // B5 sentence lifts off and lands in the chat with its source
          tl.set(fly, { opacity: 1 }, ">");
          tl.to(fly, { x: () => dx, y: () => dy, duration: 2 }, ">");
          tl.set(fly, { opacity: 0 }, ">");
          tl.to(answer, { opacity: 1, y: 0, duration: 0.8 }, "<");
          // B6 unknown question, then the email card slides to the owner inbox
          tl.to(unknown, { opacity: 1, y: 0, duration: 1 }, ">+=0.3");
          tl.to(card, { opacity: 1, xPercent: 0, duration: 1.4 }, ">");
          // Moss fades back to paper as the demo finishes.
          tl.to(moss, { opacity: 0, duration: 1 }, ">+=0.2");

          return () => {
            ScrollTrigger.removeEventListener("refreshInit", measure);
          };
        },
      );
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <section
      className="story wrap"
      id="try-it"
      aria-labelledby="story-heading"
      ref={root}
    >
      <div className="story-moss" aria-hidden="true" />
      <div className="story-intro">
        <p className="small muted">
          <span className="status-dot" />
          Watch it work
        </p>
        <h2 id="story-heading">
          It reads your pages.
          <br />
          Then it answers.
        </h2>
        <p className="story-sub">
          A fictional shop, a real clerk. Scroll to watch a question find its
          answer — and an unknown one reach the owner.
        </p>
      </div>

      <div className="story-pin">
      <div className="story-stage">
        {/* Left: the shop's own website */}
        <div className="story-shop">
          <div className="story-browser">
            <span aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>stillroom.example</span>
            <Arrow diagonal />
          </div>
          <div className="story-shop-body">
            <div className="story-shop-brand">
              The Stillroom<span>Everyday, considered.</span>
            </div>
            <nav className="story-tabs" aria-label="Pages the clerk read">
              <span className="story-tab" data-read="About">
                About
              </span>
              <span className="story-tab story-tab-active" data-read="Shipping">
                Shipping
              </span>
              <span className="story-tab" data-read="Visit">
                Visit
              </span>
            </nav>
            <div className="story-page">
              <p className="story-page-label">Shipping &amp; returns</p>
              <p>
                <span className="story-fly-anchor">
                  <span className="story-highlight">
                    We ship across the United Kingdom and to Canada.
                  </span>
                </span>{" "}
                UK delivery costs £4.50 and is free on orders over £60. Delivery
                to Canada costs £12 and usually takes 7 to 10 working days.
              </p>
            </div>
          </div>
        </div>

        {/* The sentence that lifts off the page and lands in the chat */}
        <span className="story-fly" aria-hidden="true">
          We ship across the United Kingdom and to Canada.
        </span>

        {/* Right: the clerk, with the owner inbox stacked beneath it */}
        <div className="story-right">
        <div className="story-chat">
          <div className="story-chat-header">
            <div className="story-avatar">
              <Mark inverse />
            </div>
            <div>
              <h3>The Stillroom</h3>
              <p>
                <span className="status-dot" /> Your shop clerk · Sample shop
              </p>
            </div>
          </div>
          <div className="story-log">
            <div className="story-msg assistant">
              <p>Hello, welcome to The Stillroom. What can I help you find?</p>
            </div>
            <div className="story-msg user story-q">
              <p>Do you ship to Canada?</p>
            </div>
            <div className="story-msg assistant story-answer">
              <p>
                <span className="story-answer-slot">
                  We ship across the United Kingdom and to Canada.
                </span>
              </p>
              <div className="story-cite">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4 2h6l3 3v9H4V2Zm5 0v4h4M6 9h5M6 11h4" stroke="currentColor" />
                </svg>
                Shipping &amp; returns
                <span aria-hidden="true">↗</span>
              </div>
            </div>
            <div className="story-unknown">
              <div className="story-msg user">
                <p>Do you restock the Forest tote?</p>
              </div>
              <div className="story-msg assistant">
                <p>
                  I don’t know from the shop’s pages. Leave your email and the
                  shop can follow up.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* The owner's inbox tray that the email card slides into */}
        <div className="story-inbox">
          <p className="story-inbox-label">Owner inbox</p>
          <div className="story-email-card">
            <p className="story-email-q">“Do you restock the Forest tote?”</p>
            <p className="story-email-meta">visitor@example.com · just now</p>
          </div>
        </div>
        </div>
      </div>
      </div>

      <div className="story-foot">
        <p>
          It only answers from your pages. If the answer is not there, it says
          so — and takes an email.
        </p>
        <Link href="/example" className="text-link">
          Open the full example
          <Arrow diagonal />
        </Link>
      </div>
    </section>
  );
}
