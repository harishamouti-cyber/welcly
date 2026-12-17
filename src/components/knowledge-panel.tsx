"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { KnowledgeDoc } from "@/lib/types";

export function KnowledgePanel({
  slug,
  docs,
  part = "both",
  prefill,
}: {
  slug: string;
  docs: KnowledgeDoc[];
  /** The form, the list of extras, or both. */
  part?: "form" | "list" | "both";
  /** Opened from a "Not found yet" topic: the form starts filled in. */
  prefill?: { title: string; content: string } | null;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const router = useRouter();

  return (
    <div className="knowledge-panel">
      {part !== "list" ? (
      <section className="studio-card" aria-labelledby="write-knowledge-title">
        <h2 id="write-knowledge-title">Write it here</h2>
        <p className="small muted">
          A note, a price list, or a question and its answer.
        </p>
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setStatus("");
            const formEl = e.currentTarget; // React clears currentTarget after the first await
            const form = new FormData(formEl);
            try {
              const response = await fetch(`/api/shops/${slug}/knowledge`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  kind: form.get("kind"),
                  title: form.get("title"),
                  content: form.get("content"),
                }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              setStatus("Added to Mae’s knowledge.");
              formEl.reset();
              router.refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not save.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="field">
            <label htmlFor="kind">Type</label>
            <select id="kind" name="kind" defaultValue={prefill ? "qa" : "text"}>
              <option value="text">Text note</option>
              <option value="qa">Custom Q&A</option>
              <option value="pdf">PDF text (paste extracted text)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="title">Title or question</label>
            <input id="title" name="title" required maxLength={160} defaultValue={prefill?.title || ""} />
          </div>
          <div className="field">
            <label htmlFor="content">Content or answer</label>
            <textarea
              id="content"
              name="content"
              required
              maxLength={100000}
              rows={8}
              defaultValue={prefill?.content || ""}
              autoFocus={Boolean(prefill)}
            />
            <p className="small muted">
              Have the file? Use the Upload a file tab instead. Pasted text is
              searched the same way as your website pages.
            </p>
          </div>
          <button className="btn" disabled={busy}>
            {busy ? "Saving…" : "Add knowledge"}
          </button>
          {status && (
            <p className="success" role="status">
              {status}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      </section>
      ) : null}

      {part !== "form" ? (
      <section className="knowledge-list">
        <h2>Your extras</h2>
        {docs.length ? (
          <ul>
            {docs.map((doc) => (
              <li key={doc.id}>
                <div>
                  <strong>{doc.title}</strong>
                  <span className="studio-tag">{doc.kind}</span>
                  <p className="small muted">{doc.content.slice(0, 180)}</p>
                </div>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/shops/${slug}/knowledge`, {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: doc.id }),
                    });
                    router.refresh();
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">No extra knowledge yet.</p>
        )}
      </section>
      ) : null}
    </div>
  );
}
