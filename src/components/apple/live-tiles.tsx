"use client";

import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------------------------------
 * Live tiles: each highlight card runs a small, real-time demo of the product while it is on
 * screen (typing, streaming answers, a crawl feed, a setup clock, an inbox). Everything stops
 * off screen. Under reduced motion (or before the card is seen) each card shows a still,
 * finished state, so the content always reads.
 * ---------------------------------------------------------------------------------------- */

type Sleep = (ms: number) => Promise<void>;

/** True while the element is on screen and the visitor has not asked for reduced motion. */
function useLive<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, live] as const;
}

/**
 * Runs `script` in a loop while `active`; every sleep aborts the moment it stops. `rest` puts
 * the tile back in a finished state when it stops (scrolled away), so it is never left half typed.
 */
function useScript(
  active: boolean,
  script: (sleep: Sleep) => Promise<void>,
  rest?: () => void,
) {
  const restRef = useRef(rest);
  useEffect(() => {
    restRef.current = rest;
  });
  const scriptRef = useRef(script);
  useEffect(() => {
    scriptRef.current = script;
  });
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const sleep: Sleep = (ms) =>
      new Promise((res, rej) =>
        window.setTimeout(() => (alive ? res() : rej(new Error("stop"))), ms),
      );
    (async () => {
      try {
        while (alive) await scriptRef.current(sleep);
      } catch {
        /* stopped */
      }
    })();
    return () => {
      alive = false;
      restRef.current?.();
    };
  }, [active]);
}

async function typeOut(
  text: string,
  set: (s: string) => void,
  sleep: Sleep,
  ms = 38,
) {
  for (let i = 1; i <= text.length; i++) {
    set(text.slice(0, i));
    await sleep(ms);
  }
}
async function streamWords(
  text: string,
  set: (s: string) => void,
  sleep: Sleep,
  ms = 70,
) {
  const words = text.split(" ");
  for (let i = 1; i <= words.length; i++) {
    set(words.slice(0, i).join(" "));
    await sleep(ms);
  }
}

function Dots() {
  return (
    <span className="lv-dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

/* 1. Every answer shows its page: a live Q&A with sources ------------------------------- */
const CITES = [
  [
    "Can I return an opened bag?",
    "Only unopened bags, within 30 days.",
    "Shipping and returns",
  ],
  [
    "Do you have oat milk?",
    "Yes, oat and almond milk at no extra cost.",
    "Café menu",
  ],
  [
    "Are you open on Sunday?",
    "Yes, Sunday 9 to 4 at Bridge Street.",
    "Hours and help",
  ],
] as const;

export function LiveCite() {
  const [ref, live] = useLive<HTMLDivElement>();
  const [q, setQ] = useState<string>(CITES[0][0]);
  const [thinking, setThinking] = useState(false);
  const [a, setA] = useState<string>(CITES[0][1]);
  const [src, setSrc] = useState<string | null>(CITES[0][2]);
  const turn = useRef(0);

  useScript(live, async (sleep) => {
    const [qq, aa, ss] = CITES[turn.current % CITES.length];
    turn.current += 1;
    setQ("");
    setA("");
    setSrc(null);
    setThinking(false);
    await sleep(500);
    await typeOut(qq, setQ, sleep);
    await sleep(350);
    setThinking(true);
    await sleep(900);
    setThinking(false);
    await streamWords(aa, setA, sleep);
    await sleep(250);
    setSrc(ss);
    await sleep(4800);
  }, () => {
    const [qq, aa, ss] = CITES[(turn.current + CITES.length - 1) % CITES.length];
    setQ(qq);
    setA(aa);
    setSrc(ss);
    setThinking(false);
  });

  return (
    <div className="ap-mini lv-chat" ref={ref} aria-hidden="true">
      {q ? <p className="ap-b is-me">{q}</p> : null}
      {thinking ? (
        <p className="ap-b is-bot lv-think">
          <Dots />
        </p>
      ) : null}
      {a ? (
        <div className="ap-b is-bot">
          <p>{a}</p>
          {src ? (
            <p className="ap-b-src lv-in" key={src}>
              {src}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* 2. Setup clock: 0:00 to 1:00 while pages are read ------------------------------------- */
const SETUP = [
  [2, "Found 31 public pages"],
  [12, "Read Shipping and returns"],
  [22, "Read Hours and help"],
  [31, "Found 12 products"],
  [42, "Answer tests: 4 of 4 pass"],
  [56, "Ready to install"],
] as const;

export function LiveSetup() {
  const [ref, live] = useLive<HTMLDivElement>();
  const [sec, setSec] = useState(60);
  const [done, setDone] = useState(true);

  useScript(live, async (sleep) => {
    setDone(false);
    for (let s = 0; s <= 60; s++) {
      setSec(s);
      await sleep(95);
    }
    setDone(true);
    await sleep(2600);
  });

  const line =
    [...SETUP].reverse().find(([at]) => sec >= at)?.[1] ??
    "Reading northbank.coffee";
  const clock = `0:${String(sec).padStart(2, "0")}`.replace("0:60", "1:00");

  return (
    <div className="lv-setup" ref={ref}>
      <p className="ap-big" aria-label="About 60 seconds">
        <span className="ap-count">{clock}</span>
      </p>
      <div className="ap-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${sec / 60})` }} />
      </div>
      <p className="lv-log" aria-hidden="true">
        {done ? (
          <span className="lv-live lv-in">
            <i /> Live on northbank.coffee
          </span>
        ) : (
          <span className="lv-in" key={line}>
            {line}
          </span>
        )}
      </p>
    </div>
  );
}

/* 3. Crawl feed: pages arrive and resolve ------------------------------------------------- */
type Feed = {
  id: number;
  path: string;
  status: string;
  kind: "ok" | "no" | "out";
  pending: boolean;
};
const FEED: Array<[string, string, Feed["kind"]]> = [
  ["/shipping", "Read", "ok"],
  ["/account", "Needs a login", "no"],
  ["/products/espresso", "Read", "ok"],
  ["instagram.com", "Not your site", "no"],
  ["/wholesale", "Left out by you", "out"],
  ["/faq", "Read", "ok"],
  ["/checkout", "Private", "no"],
  ["/about", "Read", "ok"],
];
const FEED_START: Feed[] = FEED.slice(0, 3).map(([path, status, kind], i) => ({
  id: i,
  path,
  status,
  kind,
  pending: false,
}));

export function LiveCrawl() {
  const [ref, live] = useLive<HTMLUListElement>();
  const [rows, setRows] = useState<Feed[]>(FEED_START);
  const n = useRef(3);

  useScript(live, async (sleep) => {
    const id = n.current;
    const [path, status, kind] = FEED[id % FEED.length];
    n.current += 1;
    setRows((r) => [...r.slice(-2), { id, path, status, kind, pending: true }]);
    await sleep(650);
    setRows((r) => r.map((x) => (x.id === id ? { ...x, pending: false } : x)));
    await sleep(900);
  });

  return (
    <ul className="ap-pages lv-feed" ref={ref} aria-hidden="true">
      {rows.map((r) => (
        <li key={r.id} className="lv-in">
          <span>{r.path}</span>
          {r.pending ? (
            <i className="lv-reading">Reading</i>
          ) : (
            <i className={`lv-st is-${r.kind}`}>{r.status}</i>
          )}
        </li>
      ))}
    </ul>
  );
}

/* 4. Languages: visitors write in theirs, the answer comes back in the same one ---------- */
const LANGS = [
  [
    "Español",
    "¿Hacen envíos a Canadá?",
    "Sí, a Canadá cuesta £12 y tarda de 7 a 10 días.",
  ],
  [
    "Français",
    "Vous êtes ouverts le dimanche ?",
    "Oui, le dimanche de 9 h à 16 h.",
  ],
  [
    "Deutsch",
    "Habt ihr Hafermilch?",
    "Ja, Hafer- und Mandelmilch ohne Aufpreis.",
  ],
  [
    "Italiano",
    "Posso restituire un sacchetto aperto?",
    "Solo sacchetti chiusi, entro 30 giorni.",
  ],
] as const;

export function LiveLangs() {
  const [ref, live] = useLive<HTMLDivElement>();
  const [k, setK] = useState(0);
  const [q, setQ] = useState<string>(LANGS[0][1]);
  const [thinking, setThinking] = useState(false);
  const [a, setA] = useState<string>(LANGS[0][2]);
  const turn = useRef(0);

  useScript(live, async (sleep) => {
    const i = turn.current % LANGS.length;
    turn.current += 1;
    setK(i);
    setQ("");
    setA("");
    await sleep(450);
    await typeOut(LANGS[i][1], setQ, sleep, 34);
    setThinking(true);
    await sleep(750);
    setThinking(false);
    await streamWords(LANGS[i][2], setA, sleep, 75);
    await sleep(4500);
  }, () => {
    const i = (turn.current + LANGS.length - 1) % LANGS.length;
    setK(i);
    setQ(LANGS[i][1]);
    setA(LANGS[i][2]);
    setThinking(false);
  });

  return (
    <div className="lv-langs" ref={ref} aria-hidden="true">
      <p className="ap-langs">
        {LANGS.map(([name], i) => (
          <span key={name} className={i === k ? "is-hot" : undefined}>
            {name}
          </span>
        ))}
      </p>
      <div className="ap-mini lv-chat is-small">
        {q ? <p className="ap-b is-me">{q}</p> : null}
        {thinking ? (
          <p className="ap-b is-bot lv-think">
            <Dots />
          </p>
        ) : null}
        {a ? <p className="ap-b is-bot">{a}</p> : null}
      </div>
    </div>
  );
}

/* 5. Inbox: missed questions arrive, get answered once, and clear ------------------------ */
type Miss = {
  id: number;
  text: string;
  count: number;
  state: "open" | "new" | "writing" | "done";
};
const MISSES = [
  "Do you sell gift cards?",
  "Is the decaf Swiss Water?",
  "Delivery to Lisbon?",
  "Can I collect in store?",
  "Do you do wholesale?",
];
const INBOX_START: Miss[] = [
  { id: 0, text: MISSES[0], count: 6, state: "open" },
  { id: 1, text: MISSES[1], count: 3, state: "open" },
];

export function LiveInbox() {
  const [ref, live] = useLive<HTMLUListElement>();
  const [rows, setRows] = useState<Miss[]>(INBOX_START);
  const next = useRef(2);

  useScript(live, async (sleep) => {
    // A visitor asks something already on the list: its count goes up.
    await sleep(900);
    setRows((r) =>
      r.map((x, i) =>
        i === 0 ? { ...x, count: x.count + 1, state: "new" } : x,
      ),
    );
    await sleep(900);
    setRows((r) =>
      r.map((x) => ({ ...x, state: x.state === "new" ? "open" : x.state })),
    );
    // A new question arrives.
    const id = next.current;
    next.current += 1;
    setRows((r) =>
      [
        ...r,
        {
          id,
          text: MISSES[id % MISSES.length],
          count: 1,
          state: "new",
        } as Miss,
      ].slice(-3),
    );
    await sleep(1100);
    // The owner answers the top one once.
    setRows((r) =>
      r.map((x, i) =>
        i === 0
          ? { ...x, state: "writing" }
          : x.state === "new"
            ? { ...x, state: "open" }
            : x,
      ),
    );
    await sleep(1300);
    setRows((r) => r.map((x, i) => (i === 0 ? { ...x, state: "done" } : x)));
    await sleep(1100);
    setRows((r) => r.slice(1));
    await sleep(400);
  });

  return (
    <ul className="ap-pages lv-inbox" ref={ref} aria-hidden="true">
      {rows.map((r) => (
        <li key={r.id} className={`lv-in is-${r.state}`}>
          <span>{r.text}</span>
          {r.state === "writing" ? (
            <b className="lv-writing">Writing answer</b>
          ) : r.state === "done" ? (
            <b className="lv-done">Answered</b>
          ) : (
            <b key={r.count} className="lv-bump">
              {r.count === 1 ? "new" : `${r.count} times`}
            </b>
          )}
        </li>
      ))}
    </ul>
  );
}
