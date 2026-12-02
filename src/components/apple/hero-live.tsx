"use client";

import { useEffect, useRef, useState } from "react";

/* The first screen's live panel: conversations from different kinds of shops arrive one after
 * another. The newest types and answers in front; earlier ones slide back into a stack.
 * Runs only while on screen; under reduced motion it shows finished conversations, still. */

type Conv = {
  shop: string;
  kind: string;
  q: string;
  a: string;
  src: string | null;
};

const CONVS: Conv[] = [
  {
    shop: "Northbank Coffee",
    kind: "Café",
    q: "Do you have oat milk?",
    a: "Yes, oat and almond milk at no extra cost.",
    src: "Café menu",
  },
  {
    shop: "Bloom Studio",
    kind: "Salon",
    q: "Any free slots on Saturday?",
    a: "Saturday has 10:30 and 2:00 open. Want me to book one?",
    src: "Book online",
  },
  {
    shop: "Oak & Thread",
    kind: "Boutique",
    q: "Does the linen shirt run small?",
    a: "It runs true to size. The size guide says go up one for a loose fit.",
    src: "Size guide",
  },
  {
    shop: "Harbour Dental",
    kind: "Clinic",
    q: "Do you take new patients?",
    a: "I don’t know. It isn’t on Harbour Dental’s pages, so I won’t guess. Leave your email and they’ll reply.",
    src: null,
  },
];

type Live = {
  id: number;
  conv: Conv;
  q: string;
  a: string;
  thinking: boolean;
  src: boolean;
};
const done = (id: number, c: Conv): Live => ({
  id,
  conv: c,
  q: c.q,
  a: c.a,
  thinking: false,
  src: true,
});
const START: Live[] = [
  done(-2, CONVS[2]),
  done(-1, CONVS[1]),
  done(0, CONVS[0]),
];

export function HeroLive() {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [stack, setStack] = useState<Live[]>(START);
  const turn = useRef(1);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), {
      threshold: 0.3,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!live) return;
    let alive = true;
    const sleep = (ms: number) =>
      new Promise<void>((res, rej) =>
        window.setTimeout(() => (alive ? res() : rej(new Error("stop"))), ms),
      );
    const patch = (id: number, p: Partial<Live>) =>
      setStack((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)));

    (async () => {
      try {
        while (alive) {
          await sleep(2400);
          const id = turn.current;
          const conv = CONVS[id % CONVS.length];
          turn.current += 1;
          setStack((s) => [
            ...s.slice(-2),
            { id, conv, q: "", a: "", thinking: false, src: false },
          ]);
          await sleep(450);
          for (let i = 1; i <= conv.q.length; i++) {
            patch(id, { q: conv.q.slice(0, i) });
            await sleep(34);
          }
          await sleep(300);
          patch(id, { thinking: true });
          await sleep(850);
          patch(id, { thinking: false });
          const words = conv.a.split(" ");
          for (let i = 1; i <= words.length; i++) {
            patch(id, { a: words.slice(0, i).join(" ") });
            await sleep(65);
          }
          await sleep(200);
          patch(id, { src: true });
        }
      } catch {
        /* stopped */
      }
    })();
    return () => {
      alive = false;
    };
  }, [live]);

  const n = stack.length;
  return (
    <div className="hx-live" ref={ref} aria-hidden="true">
      <p className="hx-live-tag">
        <span className="hx-pulse" />
        Answering on shop websites
      </p>
      <div className="hx-stack">
        {stack.map((c, i) => {
          const depth = n - 1 - i; // 0 = front
          return (
            <div key={c.id} className={`hx-card is-d${depth}`}>
              <div className="hx-card-head">
                <span className="hx-av">{c.conv.shop[0]}</span>
                <span className="hx-shop">{c.conv.shop}</span>
                <span className="hx-kind">{c.conv.kind}</span>
              </div>
              <div className="hx-log">
                {c.q ? <p className="hx-b is-me">{c.q}</p> : null}
                {c.thinking ? (
                  <p className="hx-b is-bot">
                    <span className="lv-dots">
                      <i />
                      <i />
                      <i />
                    </span>
                  </p>
                ) : null}
                {c.a ? (
                  <div className={`hx-b is-bot${c.conv.src ? "" : " is-idk"}`}>
                    <p>{c.a}</p>
                    {c.src && c.conv.src ? (
                      <p className="hx-src">Source: {c.conv.src}</p>
                    ) : null}
                    {c.src && !c.conv.src ? (
                      <p className="hx-email">you@email.com</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
