"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Arrow } from "./brand";
import { ReadingRoom, type RoomDone, type RoomRow } from "./reading-room";
import type { CrawlEvent } from "@/lib/crawler";

// Pacing (WELCLY-READING-ROOM-SPEC.md §4): at most one new row every 0.6s,
// and no row is held more than 1.8s after it arrived.
const ROW_GAP = 600;
const MAX_HOLD = 1800;
const ANNOUNCE_EVERY = 3000;

type Queued = { event: CrawlEvent; at: number };

function hostOf(input: string) {
  try {
    return new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`).hostname;
  } catch {
    return input;
  }
}

export function CreateClerk({ compact = false }: { compact?: boolean }) {
  const [url, setUrl] = useState(""),
    [allowed, setAllowed] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  // Reading room state.
  const [open, setOpen] = useState(false),
    [host, setHost] = useState(""),
    [total, setTotal] = useState(0),
    [handled, setHandled] = useState(0),
    [rows, setRows] = useState<RoomRow[]>([]),
    [suggest, setSuggest] = useState<string | null>(null),
    [done, setDone] = useState<RoomDone | null>(null),
    [announce, setAnnounce] = useState(""),
    [fromRect, setFromRect] = useState<DOMRect | null>(null);
  const router = useRouter();
  const row = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const queue = useRef<Queued[]>([]);
  const timer = useRef<number | null>(null);
  const latest = useRef("");
  const finished = useRef(false);

  function reset() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    queue.current = [];
    latest.current = "";
    finished.current = false;
    setTotal(0);
    setHandled(0);
    setRows([]);
    setSuggest(null);
    setDone(null);
    setAnnounce("");
  }

  function closeRoom(message: string) {
    reset();
    setOpen(false);
    setPending(false);
    setError(message);
  }

  function cancel() {
    abort.current?.abort();
    abort.current = null;
    closeRoom("");
  }

  // Apply one event to what the owner sees.
  function apply(event: CrawlEvent) {
    switch (event.type) {
      case "open":
        setHost(event.host);
        break;
      case "plan":
        setTotal(event.total);
        break;
      case "page":
        setHandled((h) => h + 1);
        setRows((r) => [
          { key: `${event.n}-${event.path}`, path: event.path, title: event.title, found: event.found },
          ...r,
        ]);
        latest.current = event.found
          ? `${event.n} ${event.n === 1 ? "page" : "pages"} read. Found on ${event.title}: ${event.found}`
          : `${event.n} ${event.n === 1 ? "page" : "pages"} read.`;
        break;
      case "skip":
        setHandled((h) => h + 1);
        break;
      case "catalog":
        setHandled((h) => h + 1);
        setRows((r) => [
          { key: "catalog", path: "/products", title: "Products", found: null, catalog: event.count },
          ...r,
        ]);
        break;
      case "suggest":
        setSuggest(event.question);
        break;
      case "done":
        finished.current = true;
        abort.current = null;
        setHandled((h) => Math.max(h, 1));
        setTotal((t) => t || 1);
        setDone({ slug: event.slug, pages: event.pages, skipped: event.skipped });
        setAnnounce(
          `Your clerk has read ${event.pages} ${event.pages === 1 ? "page" : "pages"}. Meet your clerk.`,
        );
        break;
      case "error":
        finished.current = true;
        abort.current = null;
        closeRoom(event.message);
        break;
    }
  }

  // Drain the queue: rows are paced, everything else applies at once.
  function drain() {
    timer.current = null;
    const item = queue.current.shift();
    if (!item) return;
    apply(item.event);
    const isRow = item.event.type === "page" || item.event.type === "catalog";
    const next = queue.current[0];
    const wait = !isRow || !next ? 0 : Math.max(0, Math.min(ROW_GAP, next.at + MAX_HOLD - Date.now()));
    if (next) timer.current = window.setTimeout(drain, wait);
    else if (isRow) timer.current = window.setTimeout(drain, ROW_GAP);
  }

  function push(event: CrawlEvent) {
    queue.current.push({ event, at: Date.now() });
    if (timer.current === null) drain();
  }

  // Screen readers hear progress at most every few seconds.
  useEffect(() => {
    if (!open || done) return;
    const id = window.setInterval(() => {
      setAnnounce((a) => (latest.current && latest.current !== a ? latest.current : a));
    }, ANNOUNCE_EVERY);
    return () => window.clearInterval(id);
  }, [open, done]);

  // Esc cancels while reading.
  useEffect(() => {
    if (!open || done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(
    () => () => {
      abort.current?.abort();
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  async function create(site: string, permission: boolean) {
    reset();
    setPending(true);
    setError("");
    setHost(hostOf(site));
    setFromRect(row.current?.getBoundingClientRect() ?? null);
    setOpen(true);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const response = await fetch("/api/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({ url: site, allowed: permission }),
        signal: controller.signal,
      });
      const type = response.headers.get("content-type") || "";
      if (!response.ok || !type.includes("ndjson") || !response.body) {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        router.push(`/dashboard/${result.slug}`);
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done: ended } = await reader.read();
        if (ended) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) push(JSON.parse(line) as CrawlEvent);
      }
      if (buffer.trim()) push(JSON.parse(buffer) as CrawlEvent);
      // The stream ended without a result: the connection dropped.
      if (!queue.current.some((q) => q.event.type === "done" || q.event.type === "error") && !finished.current)
        push({ type: "error", message: "The connection dropped while reading. Please try again." });
    } catch (err) {
      if (controller.signal.aborted) return;
      closeRoom(err instanceof Error && err.message ? err.message : "We could not read that website.");
    }
  }

  const progress = done ? 1 : total ? Math.min(1, handled / total) : 0;

  return (
    <div className={`create-clerk ${compact ? "compact" : ""} ${open ? "is-reading" : ""}`}>
      {open ? (
        <ReadingRoom
          host={host}
          progress={progress}
          rows={rows}
          suggest={suggest}
          done={done}
          skipped={done?.skipped ?? 0}
          announce={announce}
          fromRect={fromRect}
          onCancel={cancel}
        />
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void create(url, allowed);
            }}
          >
            <label htmlFor={compact ? "shop-url-bottom" : "shop-url"} className="sr-only">
              Your shop website
            </label>
            <div className="url-row" ref={row}>
              <span className="url-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.3" />
                  <path
                    d="M4 12h16M12 4c5 5 5 11 0 16-5-5-5-11 0-16Z"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                </svg>
              </span>
              <input
                id={compact ? "shop-url-bottom" : "shop-url"}
                type="text"
                inputMode="url"
                autoComplete="url"
                placeholder="https://your-shop.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
                maxLength={2000}
                disabled={pending}
              />
              <button className="btn" type="submit" disabled={pending}>
                Create my clerk
                <Arrow />
              </button>
            </div>
            <label className="consent">
              <input
                type="checkbox"
                checked={allowed}
                onChange={(e) => setAllowed(e.target.checked)}
                required
                disabled={pending}
              />
              <span>This is my website, or I have permission to use it.</span>
            </label>
            {error && (
              <div className="error" role="alert">
                <p>{error}</p>
                <p className="muted">
                  Try a page like /shipping or /faq, or start with the sample shop below.
                </p>
              </div>
            )}
          </form>
          <button
            className="sample-link"
            type="button"
            onClick={() => void create("https://stillroom.example", true)}
            disabled={pending}
          >
            Just looking? Start with our sample shop <Arrow diagonal />
          </button>
        </>
      )}
    </div>
  );
}
