"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CreateMae } from "@/components/create-mae";
import { Arrow } from "@/components/brand";
import type { QuoteScene } from "./quote-scene";

gsap.registerPlugin(ScrollTrigger);

const SENTENCE = "We ship to Canada for £12, in 7 to 10 working days.";

const BEATS = [
  {
    title: "A visitor asks",
    body: "Late at night, in their own words, right on your site.",
  },
  {
    title: "It finds the sentence",
    body: "Welcly searches only the public pages on the site you pasted. Nothing from the open web.",
  },
  {
    title: "Then quotes it, with the page",
    body: "The answer is your exact line, and the visitor can open the page it came from.",
  },
  {
    title: "No page, no quote",
    body: "No guessed prices or invented policies. It says it doesn’t know and takes an email for you.",
  },
];

// Beat windows on the 0..1 scroll progress of the pinned stage.
const BEAT_AT = [0.1, 0.28, 0.5, 0.74, 1.2];
const MSG_AT: Record<string, number> = {
  q1: 0.16,
  answer: 0.3,
  text: 0.67,
  source: 0.7,
  q2: 0.77,
  idk: 0.88,
  lead: 0.93,
};
const WORDS = SENTENCE.split(" ");

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (p: number, a: number, b: number) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function FoldHero() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const stage = el.querySelector<HTMLElement>(".fd-stage")!;
    const canvas = el.querySelector<HTMLCanvasElement>(".fd-canvas")!;
    const q = <T extends HTMLElement>(s: string) => Array.from(el.querySelectorAll<T>(s));
    let scene: QuoteScene | null = null;
    let mm: gsap.MatchMedia | null = null;
    let disposed = false;

    const start = async () => {
      const [{ createQuoteScene }] = await Promise.all([
        import("./quote-scene"),
        document.fonts?.ready,
      ]);
      if (disposed) return;
      try {
        scene = createQuoteScene(canvas, {
          mobile: window.matchMedia("(max-width: 767px)").matches,
        });
      } catch {
        canvas.hidden = true; // no WebGL: the ink stage and the static story still read
        return;
      }
      const s = scene;
      canvas.classList.add("is-ready");

      mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 768px)",
          mobile: "(max-width: 767px)",
          reduce: "(prefers-reduced-motion: reduce)",
        },
        (ctx) => {
          const { mobile, reduce } = ctx.conditions as Record<string, boolean>;
          s.setMobile(Boolean(mobile));

          const ro = new ResizeObserver(() => {
            s.resize();
            if (reduce) s.render(0, 0);
          });
          ro.observe(canvas);

          if (reduce) {
            s.render(0, 0); // one still frame, no clock
            return () => ro.disconnect();
          }

          stage.classList.add("is-live");
          const copy = q(".fd-copy")[0];
          const beats = q(".fd-beat");
          const chat = q(".fd-chat")[0];
          const msgs = q("[data-msg]");
          const log = q(".fd-log")[0];
          const view = q(".fd-log-view")[0];
          const rows = msgs.filter((m) => m.parentElement === log);
          const status = q(".fd-status")[0];
          const answerText = q(".fd-answer-text")[0];
          const lift = q(".fd-lift")[0];
          const quote = q(".fd-quote")[0];
          const qWords = q(".fd-qw");
          const qSrc = q(".fd-quote-src")[0];
          let quoteW = 0;
          const state = { p: 0 };

          const tween = gsap.to(state, {
            p: 1,
            ease: "none",
            scrollTrigger: {
              trigger: stage,
              start: "top top",
              end: mobile ? "+=190%" : "+=300%",
              pin: true,
              scrub: 0.6,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });

          const set = (node: HTMLElement | undefined, o: number, y = 0, scale = 1) => {
            if (!node) return;
            node.style.opacity = o.toFixed(3);
            node.style.visibility = o < 0.01 ? "hidden" : "visible";
            node.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
          };

          const applyDom = (p: number) => {
            const c = 1 - smooth(p, 0.03, 0.12);
            set(copy, c, -40 * (1 - c));
            beats.forEach((b, i) => {
              const o = Math.min(
                smooth(p, BEAT_AT[i], BEAT_AT[i] + 0.04),
                1 - smooth(p, BEAT_AT[i + 1] - 0.04, BEAT_AT[i + 1]),
              );
              set(b, o, 18 * (1 - o));
            });
            const ch = smooth(p, 0.1, 0.16);
            set(chat, ch, 28 * (1 - ch));
            msgs.forEach((m) => {
              const at = MSG_AT[m.dataset.msg ?? ""] ?? 0;
              const o = smooth(p, at, at + 0.03);
              set(m, o, 10 * (1 - o));
            });
            // The log stays anchored to the bottom like a real chat: new rows push older ones up.
            let bottom = rows[0]?.offsetTop ?? 0;
            let prev = bottom;
            rows.forEach((r) => {
              const end = r.offsetTop + r.offsetHeight;
              bottom += (end - prev) * Number(r.style.opacity || 0);
              prev = end;
            });
            log.style.transform = `translate3d(0, ${(view.clientHeight - bottom - 16).toFixed(1)}px, 0)`;
            set(status, smooth(p, 0.3, 0.33) * (1 - smooth(p, 0.64, 0.67)));
          };

          // The sentence appears word by word between the open quote marks.
          const placeQuote = (p: number) => {
            const on = smooth(p, 0.32, 0.35) * (1 - smooth(p, 0.52, 0.55));
            if (on < 0.01) {
              quote.style.visibility = "hidden";
              return;
            }
            const a = s.anchor();
            const want = Math.round(a.w * 0.84);
            if (Math.abs(want - quoteW) > 2) {
              quoteW = want;
              quote.style.width = `${want}px`;
            }
            quote.style.visibility = "visible";
            quote.style.opacity = on.toFixed(3);
            quote.style.transform = `translate3d(${(a.x - quoteW / 2).toFixed(1)}px, ${(a.y - quote.offsetHeight / 2).toFixed(1)}px, 0)`;
            qWords.forEach((wd, i) => {
              const at = 0.34 + (i / WORDS.length) * 0.1;
              const o = smooth(p, at, at + 0.02);
              wd.style.opacity = (0.08 + 0.92 * o).toFixed(3);
            });
            qSrc.style.opacity = smooth(p, 0.45, 0.48).toFixed(3);
          };

          const placeLift = (p: number) => {
            const on = smooth(p, 0.51, 0.53) * (1 - smooth(p, 0.67, 0.69));
            if (on < 0.01) {
              lift.style.visibility = "hidden";
              return;
            }
            const a = s.anchor();
            if (!a) return;
            const sr = stage.getBoundingClientRect();
            const tr = answerText.getBoundingClientRect();
            const t = smooth(p, 0.52, 0.67);
            const ex = tr.left - sr.left + tr.width / 2;
            const ey = tr.top - sr.top + tr.height / 2;
            const x = a.x + (ex - a.x) * t;
            const y = a.y + (ey - a.y) * t - Math.sin(Math.PI * t) * 70;
            const startScale = Math.min(2.2, Math.max(0.6, (a.w * 0.84) / Math.max(1, tr.width)));
            const sc = startScale + (1 - startScale) * t;
            lift.style.width = `${tr.width}px`;
            lift.style.visibility = "visible";
            lift.style.opacity = on.toFixed(3);
            lift.style.transform = `translate3d(${(x - tr.width / 2).toFixed(1)}px, ${(y - tr.height / 2).toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
          };

          // Desktop fine pointer: the sculpture leans toward it.
          const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
          const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
          const onMove = (e: PointerEvent) => {
            ptr.tx = (e.clientX / window.innerWidth) * 2 - 1;
            ptr.ty = (e.clientY / window.innerHeight) * 2 - 1;
          };
          if (fine && !mobile) window.addEventListener("pointermove", onMove, { passive: true });

          let visible = true;
          const io = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
          });
          io.observe(stage);

          let lastP = -1;
          const tick = (time: number) => {
            if (!visible) return;
            ptr.x += (ptr.tx - ptr.x) * 0.06;
            ptr.y += (ptr.ty - ptr.y) * 0.06;
            s.render(time, state.p, ptr.x, ptr.y);
            if (state.p !== lastP) {
              lastP = state.p;
              applyDom(state.p);
            }
            placeQuote(state.p);
            placeLift(state.p);
          };
          applyDom(0);
          gsap.ticker.add(tick);

          return () => {
            gsap.ticker.remove(tick);
            window.removeEventListener("pointermove", onMove);
            io.disconnect();
            ro.disconnect();
            tween.scrollTrigger?.kill();
            tween.kill();
            stage.classList.remove("is-live");
            [copy, chat, status, lift, log, quote, qSrc, ...qWords, ...beats, ...msgs].forEach((n) => n?.removeAttribute("style"));
          };
        },
      );
    };

    start().catch((e) => console.error("fold-hero", e));
    return () => {
      disposed = true;
      mm?.revert();
      scene?.dispose();
    };
  }, []);

  return (
    <div className="fd" ref={root}>
      <div className="fd-stage">
        <div className="fd-light" aria-hidden="true" />
        <canvas className="fd-canvas" aria-hidden="true" />

        <section className="fd-hero" aria-labelledby="hero-title">
          <div className="fd-copy">
            <h1 id="hero-title" data-hero data-split>
              Every answer, quoted from your own pages.
            </h1>
            <p className="fd-sub">
              Paste your website. Welcly reads your public pages and answers visitors in your words.
              When no page says, it tells them so and takes an email for you.
            </p>
            <div className="fd-form" data-hero-form>
              <CreateMae />
              <p className="fd-alt">
                Want to see how your store scores first?{" "}
                <Link className="text-link" href="/grader">
                  Grade your store free
                  <Arrow />
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="fd-story" aria-labelledby="story-title">
          <h2 id="story-title" className="sr-only">
            How a question becomes an answer
          </h2>
          <ol className="fd-beats">
            {BEATS.map((b) => (
              <li className="fd-beat" key={b.title}>
                <h3>{b.title}</h3>
                <p>{b.body}</p>
              </li>
            ))}
          </ol>
          <figure className="fd-chat" aria-label="Example chat with Northbank Coffee, a sample shop">
            <div className="fd-chat-head">
              <span className="fd-chat-avatar" aria-hidden="true">
                N
              </span>
              <div>
                <p className="fd-chat-name">Northbank Coffee</p>
                <p className="fd-chat-bot">Mae, answering from the shop’s pages</p>
              </div>
            </div>
            <div className="fd-log-view">
            <div className="fd-log">
              <p className="fd-msg is-user" data-msg="q1">
                Do you ship to Canada?
              </p>
              <div className="fd-msg is-bot fd-answer" data-msg="answer">
                <span className="fd-status" aria-hidden="true">
                  Reading Shipping &amp; returns
                </span>
                <span className="fd-answer-text" data-msg="text">
                  {SENTENCE}
                </span>
                <span className="fd-source" data-msg="source">
                  Source: Shipping &amp; returns
                </span>
              </div>
              <p className="fd-msg is-user" data-msg="q2">
                Do you sell gift cards?
              </p>
              <p className="fd-msg is-bot" data-msg="idk">
                I don’t know. None of the shop’s pages mention gift cards.
              </p>
              <div className="fd-lead" data-msg="lead">
                <span>Leave your email and Northbank will reply.</span>
                <span className="fd-lead-field">you@example.com</span>
                <span className="fd-lead-sent">Sent to the owner’s inbox</span>
              </div>
            </div>
            </div>
            <figcaption className="fd-note">Northbank Coffee is an example shop.</figcaption>
          </figure>
        </section>

        <div className="fd-quote" aria-hidden="true">
          <p className="fd-quote-text">
            {WORDS.map((w, i) => (
              <span className="fd-qw" key={i}>
                {w}{" "}
              </span>
            ))}
          </p>
          <p className="fd-quote-src">From northbank.coffee/shipping</p>
        </div>
        <span className="fd-lift" aria-hidden="true">
          {SENTENCE}
        </span>
      </div>
    </div>
  );
}
