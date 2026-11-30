"use client";

import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";

gsap.registerPlugin(useGSAP, Flip);

const BOTS = [
  { id: "shop", name: "Mae", site: "maple-and-moss.com", welcome: "Hi, I’m Mae. Ask me about shipping, hours or the shop." },
  { id: "salon", name: "Rosa", site: "rosa-salon.co", welcome: "Hello! I can help you book a cut or colour." },
  { id: "clinic", name: "Ada", site: "northside-physio.com", welcome: "Hi, I’m Ada. Ask about treatments, prices or opening times." },
] as const;

const RAW_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://welcly.vercel.app"
).replace(/\/$/, "");
const SITE_URL = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(RAW_SITE_URL)
  ? "https://welcly.vercel.app"
  : RAW_SITE_URL;

const TONES = {
  warm: "Yes, we ship to Canada for £12 in 7 to 10 working days, and UK orders over £35 ship free.",
  brief: "Yes. Canada is £12 (7 to 10 working days); UK delivery is free over £35.",
  formal: "Yes, we deliver to Canada for £12 within 7 to 10 working days. UK orders over £35 ship free.",
} as const;

type Tone = keyof typeof TONES;
// Swatches are design tokens only: enamel, ink and slate.
const COLORS = [
  ["Enamel", "var(--accent)"],
  ["Ink", "var(--ink)"],
  ["Slate", "var(--mute)"],
] as const;

function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Several chatbots per shop, each with its own settings — previewed live. */
export function Playground() {
  const root = useRef<HTMLDivElement>(null);
  const [bot, setBot] = useState<(typeof BOTS)[number]["id"]>("shop");
  const [tone, setTone] = useState<Tone>("warm");
  const [color, setColor] = useState(0);
  const [launcher, setLauncher] = useState<"right" | "left">("right");
  const flipState = useRef<Flip.FlipState | null>(null);

  const capture = () => {
    if (!root.current || reduced()) return;
    flipState.current = Flip.getState(
      root.current.querySelectorAll("[data-flip]"),
    );
  };

  useGSAP(
    () => {
      if (!flipState.current) return;
      Flip.from(flipState.current, {
        targets: root.current?.querySelectorAll("[data-flip]"),
        duration: 0.45,
        ease: "power3.out",
        absolute: true,
        nested: true,
        onComplete: () => {
          root.current
            ?.querySelectorAll<HTMLElement>(".aw-seg-pill")
            .forEach((pill) =>
              gsap.set(pill, { clearProps: "position,top,left,width,height,transform" }),
            );
        },
      });
      gsap.from(".aw-pg-answer", { opacity: 0, y: 8, duration: 0.25, ease: "power3.out" });
      flipState.current = null;
    },
    { scope: root, dependencies: [bot, tone, color, launcher] },
  );

  const current = BOTS.find((b) => b.id === bot)!;

  return (
    <div className="aw-pg" ref={root}>
      <div className="aw-pg-controls">
        <fieldset>
          <legend>Chatbots on this account</legend>
          <div className="aw-seg" role="radiogroup" aria-label="Chatbot">
            {BOTS.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={bot === b.id}
                onClick={() => {
                  capture();
                  setBot(b.id);
                }}
              >
                {bot === b.id && <span className="aw-seg-pill" data-flip-id="seg" data-flip />}
                <span className="aw-seg-label">{b.name}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Tone</legend>
          <div className="aw-seg" role="radiogroup" aria-label="Tone">
            {(Object.keys(TONES) as Tone[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tone === t}
                onClick={() => {
                  capture();
                  setTone(t);
                }}
              >
                {tone === t && <span className="aw-seg-pill" data-flip-id="tone" data-flip />}
                <span className="aw-seg-label">{t[0].toUpperCase() + t.slice(1)}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Brand colour</legend>
          <div className="aw-swatches" role="radiogroup" aria-label="Brand colour">
            {COLORS.map(([label, value], i) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={color === i}
                aria-label={label}
                style={{ background: value }}
                onClick={() => {
                  capture();
                  setColor(i);
                }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Launcher</legend>
          <div className="aw-seg" role="radiogroup" aria-label="Launcher side">
            {(["left", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                role="radio"
                aria-checked={launcher === side}
                onClick={() => {
                  capture();
                  setLauncher(side);
                }}
              >
                {launcher === side && <span className="aw-seg-pill" data-flip-id="side" data-flip />}
                <span className="aw-seg-label">{side === "left" ? "Left" : "Right"}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <p className="aw-pg-note">
          Also per chatbot: allowed domains, lead capture on or off, booking on or off, and the languages she replies in.
        </p>
      </div>
      <div
        className="aw-pg-stage"
        data-side={launcher}
        style={{ ["--brand" as string]: COLORS[color][1] }}
        aria-live="polite"
      >
        <div className="aw-pg-site" aria-hidden="true">
          <span>{current.site}</span>
          <i />
          <i />
          <i />
        </div>
        <div className="aw-widget aw-pg-widget" data-flip-id="widget" data-flip>
          <div className="aw-widget-head">
            <span className="aw-avatar">{current.name[0]}</span>
            <div>
              <strong>{current.name}</strong>
              <span>Answers from {current.site}</span>
            </div>
          </div>
          <div className="aw-widget-body">
            <p className="aw-msg is-mae">{current.welcome}</p>
            <p className="aw-msg is-visitor">Do you ship to Canada?</p>
            <p className="aw-msg is-mae aw-pg-answer">{TONES[tone]}</p>
          </div>
        </div>
        <span className="aw-pg-launcher" data-flip-id="launcher" data-flip aria-hidden="true">
          {current.name[0]}
        </span>
      </div>
    </div>
  );
}

export function EmbedTabs() {
  const [tab, setTab] = useState<"script" | "iframe">("script");
  const code =
    tab === "script"
      ? `<script src="${SITE_URL}/embed.js"\n  data-chatbot="northbank-coffee" async></script>`
      : `<iframe src="${SITE_URL}/a/northbank-coffee"\n  title="Chat with Mae" width="380" height="600"></iframe>`;
  return (
    <div className="aw-embed">
      <div className="aw-seg" role="tablist" aria-label="Embed type">
        {(["script", "iframe"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            aria-controls="aw-embed-code"
            onClick={() => setTab(t)}
          >
            {tab === t && <span className="aw-seg-pill" />}
            <span className="aw-seg-label">{t === "script" ? "Script tag" : "Iframe"}</span>
          </button>
        ))}
      </div>
      <pre id="aw-embed-code" role="tabpanel" tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
