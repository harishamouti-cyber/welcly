"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CaretDown, CheckCircle } from "@phosphor-icons/react";

type Missed = { text: string; count: number };

/** Studio home inbox: questions the pages couldn't answer, each answered here in one go. */
export function NeedsYou({
  slug,
  bot,
  missed,
  title = "Needs you",
  note,
}: {
  slug: string;
  bot: string;
  missed: Missed[];
  title?: string;
  /** Shown instead of "asked N times" (self-test questions no shopper asked yet). */
  note?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState("");
  const open = missed.filter((m) => !done.includes(m.text));
  return (
    <section className="studio-needs needs-you" aria-labelledby={`needs-title-${note ? "test" : "chat"}`}>
      <div className="studio-card-head">
        <h2 id={`needs-title-${note ? "test" : "chat"}`}>{title}</h2>
        {missed.length > 4 && !note ? (
          <Link className="text-link" href={`/dashboard/${slug}/conversations`}>
            All missed questions
          </Link>
        ) : null}
      </div>
      {!missed.length ? (
        <p className="small muted">
          Nothing right now. When a visitor asks something your pages don&apos;t answer, it lands
          here so you can answer it once.
        </p>
      ) : !open.length ? (
        <p className="needs-clear small">
          <CheckCircle size={18} weight="fill" aria-hidden="true" />
          All answered. {bot} uses your answers from now on.
        </p>
      ) : (
        <ul>
          {open.slice(0, 4).map((m) => (
            <li key={m.text}>
              <details>
                <summary>
                  <span className="needs-q">{m.text}</span>
                  <span className="small muted">
                    {note || (m.count === 1 ? "asked once" : m.count === 2 ? "asked twice" : `asked ${m.count} times`)}
                  </span>
                  <span className="needs-answer-cue">
                    Answer
                    <CaretDown size={14} aria-hidden="true" />
                  </span>
                </summary>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const answer = String(new FormData(e.currentTarget).get("answer") || "").trim();
                    if (!answer) return;
                    setBusy(m.text);
                    setError("");
                    try {
                      const response = await fetch(`/api/shops/${slug}/knowledge`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ kind: "qa", title: m.text.slice(0, 160), content: answer }),
                      });
                      const result = await response.json();
                      if (!response.ok) throw new Error(result.error);
                      setDone((d) => [...d, m.text]);
                      router.refresh();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not save the answer.");
                    } finally {
                      setBusy(null);
                    }
                  }}
                >
                  <label className="sr-only" htmlFor={`needs-${note ? "t" : "c"}-${m.text}`}>
                    Your answer to: {m.text}
                  </label>
                  <textarea
                    id={`needs-${note ? "t" : "c"}-${m.text}`}
                    name="answer"
                    rows={3}
                    required
                    maxLength={4000}
                    placeholder="Write the answer once, in your own words…"
                  />
                  <button className="btn" disabled={busy === m.text}>
                    {busy === m.text ? "Saving…" : "Save answer"}
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
