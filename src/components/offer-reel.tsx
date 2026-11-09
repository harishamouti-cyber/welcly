"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Mark } from "./brand";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const steps = [
  {
    title: "Paste a site you may use.",
    text: "Welcly reads that public page and a short list of pages it links to. Hours, shipping, visits, questions you already answered.",
  },
  {
    title: "The answer is a passage.",
    text: "The clerk quotes your page and names it. It does not write a policy you never published.",
  },
  {
    title: "It says when it does not know.",
    text: "A price, a stock count, or an order number that is not on the site gets a plain refusal.",
  },
  {
    title: "A visitor can leave an email.",
    text: "The note waits at your counter. You reply when the shop has a quiet moment.",
  },
  {
    title: "A visit is a request.",
    text: "Turn it on and they share a preferred time. Nothing is held until you confirm it.",
  },
  {
    title: "Then you open the counter.",
    text: "One line on your website, or a link you can put in a message.",
  },
];

export function OfferReel() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const frames = gsap.utils.toArray<HTMLElement>(".reel-scene");
      const notes = gsap.utils.toArray<HTMLElement>(".reel-step");
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(frames, { autoAlpha: 0 });
        gsap.set(frames[1], { autoAlpha: 1, y: 0 });
        gsap.set(notes, { opacity: 1 });
      });
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(frames, { autoAlpha: 0, y: 16 });
        gsap.set(frames[0], { autoAlpha: 1, y: 0 });
        gsap.set(notes, { opacity: 0.35 });
        gsap.set(notes[0], { opacity: 1 });
        const tl = gsap.timeline({
          repeat: -1,
          repeatDelay: 0.5,
          paused: true,
        });
        const hold = 1.45;
        frames.forEach((frame, index) => {
          if (index === 0) return;
          const at = index * hold;
          tl.to(
            frames,
            { autoAlpha: 0, y: 12, duration: 0.35, ease: "power3.out" },
            at,
          )
            .to(
              frame,
              { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out" },
              at,
            )
            .to(notes, { opacity: 0.35, duration: 0.35 }, at)
            .to(
              notes[index],
              { opacity: 1, duration: 0.4, ease: "power3.out" },
              at,
            );
        });
        const end = frames.length * hold;
        tl.to(
          frames,
          { autoAlpha: 0, y: 12, duration: 0.35, ease: "power3.out" },
          end,
        )
          .to(
            frames[0],
            { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out" },
            end,
          )
          .to(notes, { opacity: 0.35, duration: 0.35 }, end)
          .to(notes[0], { opacity: 1, duration: 0.4, ease: "power3.out" }, end);
        ScrollTrigger.create({
          trigger: root.current,
          start: "top 75%",
          end: "bottom 20%",
          onEnter: () => tl.play(),
          onEnterBack: () => tl.play(),
          onLeave: () => tl.pause(),
          onLeaveBack: () => tl.pause(),
        });
      });
      return () => media.revert();
    },
    { scope: root },
  );
  return (
    <section
      className="offer-reel wrap"
      ref={root}
      aria-labelledby="offer-heading"
    >
      <div className="reel-copy">
        <p className="small muted">
          Stay a while. The counter has more than a greeting.
        </p>
        <h2 id="offer-heading">
          Everything a visitor
          <br />
          might need from you.
        </h2>
        <ol className="reel-steps">
          {steps.map((step, index) => (
            <li className="reel-step" key={step.title}>
              <span>0{index + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="reel-stage" aria-hidden="true">
        <div className="reel-head">
          <span className="reel-avatar">
            <Mark inverse />
          </span>
          <div>
            <strong>The Stillroom</strong>
            <p>
              <i /> Your shop clerk · Sample shop
            </p>
          </div>
        </div>
        <div className="reel-log">
          <div className="reel-scene">
            <p className="reel-bubble assistant">
              Hello, welcome to The Stillroom. What can I help you find?
            </p>
            <p className="reel-bubble user">https://stillroom.example</p>
            <p className="reel-bubble assistant">
              Reading the public pages. Shipping, visit, and the shop itself.
            </p>
            <div className="reel-chips">
              <span>Do you ship to Canada?</span>
              <span>What are your opening hours?</span>
            </div>
          </div>
          <div className="reel-scene">
            <p className="reel-bubble assistant">
              Hello, welcome to The Stillroom. What can I help you find?
            </p>
            <p className="reel-bubble user">Do you ship to Canada?</p>
            <p className="reel-bubble assistant">
              We ship across the United Kingdom and to Canada.
              <em>Shipping & returns</em>
            </p>
            <div className="reel-chips">
              <span>What are your opening hours?</span>
              <span>Are dogs welcome?</span>
            </div>
          </div>
          <div className="reel-scene">
            <p className="reel-bubble assistant">
              Hello, welcome to The Stillroom. What can I help you find?
            </p>
            <p className="reel-bubble user">Where is order 1842?</p>
            <p className="reel-bubble assistant">
              I don’t know from our website. Leave your email and the shop can
              follow up.
            </p>
            <form className="reel-form">
              <span>you@example.com</span>
              <span>Your question</span>
              <strong>Leave my email</strong>
            </form>
          </div>
          <div className="reel-scene">
            <p className="reel-bubble assistant">
              Your email is saved. The shop can follow up with you.
            </p>
            <p className="reel-bubble user">you@example.com</p>
            <p className="reel-bubble assistant">
              Saved at your counter. A person at the shop can reply.
            </p>
          </div>
          <div className="reel-scene">
            <p className="reel-bubble assistant">
              I can’t confirm a time from the website. Share a preferred day.
            </p>
            <p className="reel-bubble user">Tuesday afternoon</p>
            <p className="reel-bubble assistant">
              Not booked. Waiting for the shop to confirm.
            </p>
          </div>
          <div className="reel-scene">
            <p className="reel-bubble assistant">
              The counter is open. Share the link, or add one line to the site.
            </p>
            <p className="reel-code">{`<script src="/embed.js" data-shop="the-stillroom">`}</p>
            <p className="reel-bubble assistant">/a/the-stillroom</p>
          </div>
        </div>
        <div className="reel-compose">
          <span>Ask a question…</span>
          <i />
        </div>
        <div className="reel-foot">
          <span>Leave an email</span>
          <span>
            Welcomed by <strong>Welcly</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
