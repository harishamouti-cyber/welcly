"use client";
import { useState } from "react";
import { CopyBox } from "./copy-box";

type Row = {
  url: string;
  state: "waiting" | "working" | "done" | "failed";
  demo?: string;
  chat?: string;
  pages?: number;
  error?: string;
};

const host = (url: string) => {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** The note to send with each demo link. Plain, short, no pressure. */
export function demoMessage(site: string, link: string) {
  return [
    "Hi,",
    "",
    `I made a free chat assistant for ${site} that answers shoppers from your own website: shipping, returns, products and opening hours. When it doesn't know, it says so and takes the shopper's email for you.`,
    "",
    `You can try it here: ${link}`,
    "",
    "If you like it, you can keep it with your email. It's free.",
  ].join("\n");
}

/** Founder tool: paste shop websites, get a demo chatbot and a ready-to-send note for each. */
export function OpsDemos() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  async function run() {
    const urls = [...new Set(text.split(/[\s,]+/).map((u) => u.trim()).filter(Boolean))].slice(0, 10);
    if (!urls.length) return;
    setBusy(true);
    const next: Row[] = urls.map((url) => ({ url, state: "waiting" }));
    setRows([...next]);
    // One at a time: each read takes a few seconds and is polite to the shops' sites.
    for (let i = 0; i < next.length; i++) {
      next[i] = { ...next[i], state: "working" };
      setRows([...next]);
      try {
        const res = await fetch("/api/ops/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: next[i].url }),
        });
        const data = await res.json();
        next[i] = res.ok
          ? { ...next[i], state: "done", demo: data.demo, chat: data.chat, pages: data.pages }
          : { ...next[i], state: "failed", error: data.error || "Couldn't read this site." };
      } catch {
        next[i] = { ...next[i], state: "failed", error: "Network error. Try this one again." };
      }
      setRows([...next]);
    }
    setBusy(false);
  }

  return (
    <section className="ops-demos" aria-labelledby="demos-title">
      <h2 id="demos-title">Make demos for shops</h2>
      <p className="small muted">
        Paste up to 10 shop websites, one per line. Each gets its own chatbot and a link you can
        send the owner. They try it, and can keep it with their email.
      </p>
      <label className="sr-only" htmlFor="demo-sites">
        Shop websites
      </label>
      <textarea
        id="demo-sites"
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"northbankcoffee.com\nhttps://petallane.co.uk"}
        disabled={busy}
      />
      <button className="btn" type="button" onClick={run} disabled={busy || !text.trim()}>
        {busy ? "Making demos…" : "Make demos"}
      </button>
      {rows.length ? (
        <ol className="ops-demo-list" aria-live="polite">
          {rows.map((r) => (
            <li key={r.url} className={`is-${r.state}`}>
              <strong>{host(r.url)}</strong>
              {r.state === "waiting" ? <span className="small muted">Waiting</span> : null}
              {r.state === "working" ? <span className="small muted">Reading the site…</span> : null}
              {r.state === "failed" ? <span className="small">{r.error}</span> : null}
              {r.state === "done" && r.demo ? (
                <>
                  <span className="small muted">
                    {r.pages} {r.pages === 1 ? "page" : "pages"} read so far
                  </span>
                  {/* "Open" shows the chat itself: opening the demo link would hand the draft to this browser. */}
                  <CopyBox text={r.demo} label="Copy demo link" openHref={r.chat} variant="inline" />
                  <CopyBox text={demoMessage(host(r.url), r.demo)} label="Copy message" variant="inline" />
                </>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
