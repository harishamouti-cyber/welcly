"use client";
import { useState } from "react";

/** One-click saved replies above the owner's reply box. */
export function SavedReplies({ replies, onPick }: { replies?: string[]; onPick: (text: string) => void }) {
  if (!replies?.length) return null;
  return (
    <div className="catalog-chips saved-replies" aria-label="Saved replies">
      {replies.map((r) => (
        <button key={r} type="button" onClick={() => onPick(r)} title={r}>
          {r.length > 48 ? `${r.slice(0, 46)}…` : r}
        </button>
      ))}
    </div>
  );
}

/** Conversations: the owner's saved replies, edited next to the inbox that uses them. */
export function SavedRepliesEditor({ slug, initial }: { slug: string; initial: string[] }) {
  const [text, setText] = useState(initial.join("\n"));
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <details className="studio-card saved-replies-editor">
      <summary>
        <h2>Saved replies</h2>
        <span className="small muted">
          {initial.length ? `${initial.length} saved` : "Answers you send often, one click away"}
        </span>
      </summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setStatus("");
          try {
            const response = await fetch(`/api/shops/${slug}/settings`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ saved_replies: text }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || "Could not save.");
            setStatus("Saved. They show above the reply box.");
          } catch (err) {
            setStatus(err instanceof Error ? err.message : "Could not save.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="saved-replies">One per line, up to 20</label>
        <textarea
          id="saved-replies"
          rows={4}
          maxLength={10000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Thanks for your message! We’ll get back to you within a day.\nYour order is on its way. You’ll get a tracking email shortly."}
        />
        <div className="inbox-teach-actions">
          <button className="btn" disabled={busy}>
            {busy ? "Saving…" : "Save replies"}
          </button>
          {status ? (
            <span className="small muted" role="status">
              {status}
            </span>
          ) : null}
        </div>
      </form>
    </details>
  );
}
