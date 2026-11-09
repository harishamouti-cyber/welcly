"use client";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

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
        <div className="reel-scene">
          <p className="reel-kicker">Your website</p>
          <p className="reel-url">https://stillroom.example</p>
          <span className="reel-button">Create my clerk</span>
        </div>
        <div className="reel-scene">
          <p className="reel-kicker">From Shipping & returns</p>
          <p className="reel-question">Do you ship to Canada?</p>
          <p className="reel-answer">
            We ship across the United Kingdom and to Canada.
          </p>
        </div>
        <div className="reel-scene">
          <p className="reel-kicker">Not on the website</p>
          <p className="reel-question">Where is order 1842?</p>
          <p className="reel-answer">
            I don’t know from our website. Leave your email and the shop can
            follow up.
          </p>
        </div>
        <div className="reel-scene">
          <p className="reel-kicker">A person, when you want one</p>
          <p className="reel-url">you@example.com</p>
          <p className="reel-answer">Saved at your counter.</p>
        </div>
        <div className="reel-scene">
          <p className="reel-kicker">Visit request, if you turn it on</p>
          <p className="reel-question">Tuesday afternoon</p>
          <p className="reel-answer">Not booked. Waiting for the shop.</p>
        </div>
        <div className="reel-scene">
          <p className="reel-kicker">On your site, or in a message</p>
          <p className="reel-code">{`<script src="/embed.js" data-shop="the-stillroom">`}</p>
          <p className="reel-answer">/a/the-stillroom</p>
        </div>
      </div>
    </section>
  );
}
