"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CreateMae } from "@/components/create-mae";
import { Arrow, LogoMark } from "@/components/brand";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Full-bleed chiaroscuro museum-editorial hero + pinned 5-beat live conversation story.
 * Without JavaScript or under reduced motion, every element renders cleanly in its finished state.
 */

const ANSWER =
  "Yes, we ship to Canada for £12 in 7 to 10 working days — and our Enamel mug (£14.00) is in stock and dishwasher safe.";

const CAPTIONS = [
  {
    index: "01",
    title: "A shopper asks",
    body: "Any time of day, in their own words or language, right on your store.",
  },
  {
    index: "02",
    title: "It reads your pages",
    body: "Only your public pages and real product catalog. Never the open web.",
  },
  {
    index: "03",
    title: "Exact product, real source",
    body: "Shows the real product photo, live price, and exact page it read from. Never guesses.",
  },
  {
    index: "04",
    title: "Captures leads & cart value",
    body: "Adds to cart in-page, tracks sales from chat, and sends leads straight to your inbox.",
  },
  {
    index: "05",
    title: "One line on your site",
    body: "Paste one script tag or connect Shopify. Ready in under a minute.",
  },
] as const;

function ChatWindow() {
  return (
    <div className="ph-window">
      <div className="ph-win-head">
        <span className="ph-avatar" aria-hidden="true">
          <LogoMark size={20} />
        </span>
        <div>
          <p className="ph-win-name">Northbank Coffee</p>
          <p className="ph-win-bot">Mae, answering from store pages</p>
        </div>
        <span className="ph-win-live" aria-hidden="true">
          <i />
          Live
        </span>
      </div>
      <div className="ph-log">
        <p className="ph-msg is-bot">
          Hello, welcome to Northbank Coffee. What can I help you find?
        </p>
        <p className="ph-msg is-user" data-beat="question">
          Do you ship enamel mugs to Canada?
        </p>
        <div className="ph-reading" data-beat="reading">
          <span className="ph-reading-label">Reading</span>
          <span className="ph-chip">Shipping &amp; returns</span>
          <span className="ph-chip">Catalog</span>
          <span className="ph-chip">Home</span>
        </div>
        <div className="ph-msg is-bot ph-answer" data-beat="answer">
          <p>
            {ANSWER.split(" ").map((word, i) => (
              <span className="ph-word" key={i}>
                {word}{" "}
              </span>
            ))}
          </p>
          <div className="ph-product-mini" data-beat="product">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/demo/enamel-mug.svg" alt="" width={44} height={44} />
            <div className="ph-product-mini-info">
              <strong>Enamel mug</strong>
              <span>350ml, Navy, In stock</span>
            </div>
            <div className="ph-product-mini-cta">
              <b>£14.00</b>
              <span>Add</span>
            </div>
          </div>
          <span className="ph-source">Source: Shipping &amp; returns</span>
        </div>
        <div className="ph-lead" data-beat="lead">
          <p>Want a note when the next single-origin roast drops?</p>
          <div className="ph-lead-field">
            <span>sam@example.com</span>
            <span className="ph-lead-send">Send</span>
          </div>
        </div>
      </div>
      <div className="ph-composer" aria-hidden="true">
        <span>Ask about sizing, shipping, or products…</span>
      </div>
    </div>
  );
}

function ShopPage() {
  return (
    <div className="ph-shop" aria-hidden="true">
      <div className="ph-shop-nav">
        <strong>Northbank Coffee</strong>
        <span>Roasts</span>
        <span>Goods</span>
        <span>Shipping</span>
        <span>Visit</span>
      </div>
      <div className="ph-shop-hero">
        <p className="ph-shop-kicker">Small-batch roastery, Bristol</p>
        <p>Roasted twice a week, shipped to order.</p>
      </div>
      <div className="ph-shop-grid">
        <div className="ph-shop-item">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo/house-espresso.svg" alt="" width={40} height={40} />
          <div>
            <strong>House espresso</strong>
            <span>£9.50</span>
          </div>
        </div>
        <div className="ph-shop-item">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo/enamel-mug.svg" alt="" width={40} height={40} />
          <div>
            <strong>Enamel mug</strong>
            <span>£14.00</span>
          </div>
        </div>
        <div className="ph-shop-item">
          <i className="ph-shop-swatch" />
          <div>
            <strong>Café visit</strong>
            <span>Tue – Sun</span>
          </div>
        </div>
      </div>
      <span className="ph-bubble">Ask Mae</span>
    </div>
  );
}

export function ProductHero() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      // Desktop and tablet: the pinned story, scrubbed smoothly.
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        const stage = q(".ph-stage")[0];
        const win = q(".ph-window")[0];
        const captions = q(".ph-caption");
        stage.classList.add("is-live");

        gsap.set(q("[data-beat]"), { autoAlpha: 0, y: 12 });
        gsap.set(q(".ph-chip"), { autoAlpha: 0.3, scale: 0.96 });
        gsap.set(q(".ph-word"), { opacity: 0.18 });
        gsap.set(q(".ph-source"), { autoAlpha: 0 });
        gsap.set(captions, { autoAlpha: 0, y: 14 });
        gsap.set(q(".ph-saved"), { autoAlpha: 0, x: 24 });
        gsap.set(q(".ph-stage .ph-shop"), { autoAlpha: 0, scale: 1.06 });
        gsap.set(q(".ph-stage .ph-bubble"), { autoAlpha: 0, scale: 0.8 });

        gsap.fromTo(
          win,
          { scale: 0.86, y: "8vh", rotateX: 6 },
          {
            scale: 1,
            y: 0,
            rotateX: 0,
            ease: "none",
            scrollTrigger: { trigger: stage, start: "top bottom", end: "top top", scrub: true },
          },
        );

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: "+=240%",
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            refreshPriority: 1,
          },
        });
        const show = (el: Element | Element[], at: number) =>
          tl.to(el, { autoAlpha: 1, y: 0, duration: 0.02 }, at);
        const hide = (el: Element, at: number) =>
          tl.to(el, { autoAlpha: 0, y: -12, duration: 0.02 }, at);

        // Beat 1: 0.00 -> 0.14 (clean non-overlapping handoff)
        show(captions[0], 0);
        show(q('[data-beat="question"]'), 0.03);
        hide(captions[0], 0.14);

        // Beat 2: 0.18 -> 0.32
        show(captions[1], 0.18);
        show(q('[data-beat="reading"]'), 0.19);
        tl.to(q(".ph-chip"), { autoAlpha: 1, scale: 1, duration: 0.03, stagger: 0.025 }, 0.21);
        hide(captions[1], 0.32);

        // Beat 3: 0.36 -> 0.56 (answer reveals immediately with visible words — zero blank white box)
        show(captions[2], 0.36);
        show(q('[data-beat="answer"]'), 0.37);
        tl.to(q(".ph-word"), { opacity: 1, duration: 0.012, stagger: 0.006 }, 0.37);
        show(q('[data-beat="product"]'), 0.49);
        tl.to(q(".ph-source"), { autoAlpha: 1, duration: 0.025 }, 0.52);
        hide(captions[2], 0.56);

        // Beat 4: 0.60 -> 0.74
        show(captions[3], 0.6);
        show(q('[data-beat="lead"]'), 0.61);
        tl.to(q(".ph-saved"), { autoAlpha: 1, x: 0, duration: 0.035 }, 0.65);
        hide(captions[3], 0.74);
        tl.to(q(".ph-saved"), { autoAlpha: 0, duration: 0.02 }, 0.74);

        // Beat 5: 0.78 -> 1.00
        show(captions[4], 0.78);
        tl.to(q(".ph-stage .ph-shop"), { autoAlpha: 1, scale: 1, duration: 0.14 }, 0.78);
        const shop = q(".ph-figure .ph-shop")[0] as HTMLElement;
        const bubble = shop.querySelector<HTMLElement>(".ph-bubble")!;
        const centre = (el: HTMLElement, parent?: HTMLElement) => ({
          x: (parent?.offsetLeft || 0) + el.offsetLeft + el.offsetWidth / 2,
          y: (parent?.offsetTop || 0) + el.offsetTop + el.offsetHeight / 2,
        });
        tl.to(
          win,
          {
            x: () => centre(bubble, shop).x - centre(win as HTMLElement).x,
            y: () => centre(bubble, shop).y - centre(win as HTMLElement).y,
            scale: () => bubble.offsetWidth / (win as HTMLElement).offsetWidth,
            duration: 0.14,
            immediateRender: false,
          },
          0.8,
        );
        tl.to(win, { autoAlpha: 0, duration: 0.03 }, 0.93);
        tl.to(q(".ph-stage .ph-bubble"), { autoAlpha: 1, scale: 1, duration: 0.03 }, 0.93);
        tl.to(q(".ph-progress span"), { scaleY: 1, duration: 1 }, 0);

        return () => stage.classList.remove("is-live");
      });

      // Phones: no pin. Conversation plays cleanly once when it comes into view.
      mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.set(q("[data-beat]"), { autoAlpha: 0, y: 12 });
        gsap.set(q(".ph-word"), { opacity: 0 });
        gsap.set(q(".ph-source"), { autoAlpha: 0 });
        const tl = gsap.timeline({
          scrollTrigger: { trigger: q(".ph-window")[0], start: "top 78%", once: true },
          defaults: { ease: "power3.out", duration: 0.4 },
        });
        tl.to(q('[data-beat="question"]'), { autoAlpha: 1, y: 0 })
          .to(q('[data-beat="reading"]'), { autoAlpha: 1, y: 0 }, "+=0.08")
          .to(q('[data-beat="answer"]'), { autoAlpha: 1, y: 0 }, "+=0.14")
          .to(q(".ph-word"), { opacity: 1, duration: 0.04, stagger: 0.02, ease: "none" }, "<")
          .to(q('[data-beat="product"]'), { autoAlpha: 1, y: 0 }, "+=0.06")
          .to(q(".ph-source"), { autoAlpha: 1 })
          .to(q('[data-beat="lead"]'), { autoAlpha: 1, y: 0 });
      });
    },
    { scope: root },
  );

  return (
    <div className="ph" ref={root}>
      <section className="ph-intro is-editorial-hero" aria-labelledby="hero-title">
        <div className="ph-hero-media" aria-hidden="true">
          <Image
            src="/art/hero-counter.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="ph-hero-img"
          />
          <div className="ph-hero-scrim" />
        </div>
        <div className="ph-frame-lines" aria-hidden="true" />
        <div className="ph-editorial-inner">
          <div className="ph-editorial-stack">
            <h1 id="hero-title" data-hero data-split>
              Your shop, <br />
              <em>answering.</em>
            </h1>
            <p className="ph-sub">
              Paste your website. Welcly reads your public pages and real catalog so shoppers get
              honest answers in your own words, real product photos, and an easy way to reach you.
            </p>
            <div className="ph-form" data-hero-form>
              <CreateMae />
              <div className="ph-alt-action">
                <span>Want to see how your store scores first?</span>
                <Link className="text-link" href="/grader">
                  Grade your store free
                  <Arrow />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ph-story" aria-labelledby="story-title">
        <div className="ph-story-art" aria-hidden="true">
          <Image
            src="/art/chapter-craft.jpg"
            alt=""
            fill
            sizes="100vw"
            className="ph-story-art-img"
          />
        </div>
        <h2 id="story-title" className="sr-only">
          How a question becomes an answer
        </h2>
        <div className="ph-stage">
          <div className="ph-progress" aria-hidden="true">
            <span />
          </div>
          <ol className="ph-captions">
            {CAPTIONS.map((c) => (
              <li className="ph-caption" key={c.title}>
                <span className="ph-step-index">{c.index}</span>
                <h3>{c.title}</h3>
                <p>{c.body}</p>
              </li>
            ))}
          </ol>
          <figure
            className="ph-figure"
            aria-label="Example conversation with Northbank Coffee, a sample shop"
          >
            <ShopPage />
            <ChatWindow />
            <p className="ph-saved" aria-hidden="true">
              Lead and cart value saved to Studio
            </p>
          </figure>
          <figure
            className="ph-docked"
            aria-label="The chatbot docked in the corner of a shop page"
          >
            <ShopPage />
          </figure>
        </div>
      </section>
    </div>
  );
}
