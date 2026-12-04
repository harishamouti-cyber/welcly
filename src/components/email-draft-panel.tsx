"use client";
import { useState } from "react";
import type { Citation } from "@/lib/types";

/** Paste a customer email, get a reply drafted only from the shop's pages, then copy it. */
export function EmailDraftPanel({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [sources, setSources] = useState<Citation[]>([]);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <section className="studio-card" aria-labelledby="email-draft-title">
      <h2 id="email-draft-title">Draft a reply to a customer email</h2>
      <p className="small muted">
        Paste an email you received. The draft uses only your website’s pages, so check it, edit
        it, and send it from your own inbox. Nothing is sent from here.
      </p>
      <form
        className="field"
        onSubmit={async (e) => {
          e.preventDefault();
          const email = String(new FormData(e.currentTarget).get("email") || "");
          setBusy(true);
          setNote("");
          setDraft(null);
          setCopied(false);
          try {
            const res = await fetch(`/api/shops/${slug}/draft-reply`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            });
            const out = await res.json();
            if (!res.ok) throw new Error(out.error || "Please try again.");
            setSources(out.sources || []);
            if (out.draft) setDraft(out.draft);
            else setNote("Your pages don’t answer this one, so there is no draft. Reply yourself, then teach the answer in your inbox.");
          } catch (err) {
            setNote(err instanceof Error ? err.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="customer-email">Customer’s email</label>
        <textarea id="customer-email" name="email" rows={5} required maxLength={8000} />
        <button className="btn secondary" type="submit" disabled={busy}>
          {busy ? "Drafting…" : "Draft a reply"}
        </button>
      </form>
      {note ? (
        <p className="small" role="status">
          {note}
        </p>
      ) : null}
      {draft !== null ? (
        <div className="field">
          <label htmlFor="email-draft">Draft (edit before sending)</label>
          <textarea id="email-draft" rows={8} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button
            type="button"
            className="btn secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                setCopied(true);
              } catch {
                setNote("Copy didn’t work. Select the text and copy it.");
              }
            }}
          >
            {copied ? "Copied" : "Copy draft"}
          </button>
          {sources.length ? (
            <p className="small muted">
              From:{" "}
              {sources.map((s, i) => (
                <span key={i}>
                  {i ? ", " : ""}
                  {s.url.startsWith("http") ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                </span>
              ))}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
