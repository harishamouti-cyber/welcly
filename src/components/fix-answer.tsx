"use client";
import { useState } from "react";

/** "Fix this answer": saves the owner's answer to the visitor's question as the chatbot's own Q&A. */
export function FixAnswer({ slug, question, current }: { slug: string; question: string; current: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [saved, setSaved] = useState(false);

  if (saved)
    return (
      <p className="fix-answer-done small" role="status">
        Saved. It is used from now on for this question, the same question in other words, and in any language.
      </p>
    );

  return (
    <div className="fix-answer">
      {!open ? (
        <button type="button" className="text-button" onClick={() => setOpen(true)}>
          Fix this answer
        </button>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setStatus("");
            const answer = String(new FormData(e.currentTarget).get("answer") || "").trim();
            try {
              const response = await fetch(`/api/shops/${slug}/knowledge`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ kind: "qa", title: question.slice(0, 160), content: answer }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              setSaved(true);
            } catch (err) {
              setStatus(err instanceof Error ? err.message : "Could not save the answer.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="small" htmlFor={`fix-${question.slice(0, 24)}`}>
            The right answer to “{question}”
          </label>
          <textarea
            id={`fix-${question.slice(0, 24)}`}
            name="answer"
            required
            minLength={8}
            maxLength={4000}
            rows={4}
            defaultValue={current}
          />
          <div className="fix-answer-row">
            <button className="btn" disabled={busy}>
              {busy ? "Saving…" : "Save answer"}
            </button>
            <button type="button" className="btn secondary" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          {status && (
            <p className="error small" role="alert">
              {status}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
