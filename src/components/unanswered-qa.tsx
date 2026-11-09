"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function UnansweredQa({
  slug,
  items,
}: {
  slug: string;
  items: Array<{ id: string; content: string; created_at: string }>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

  if (!items.length) return null;

  return (
    <section className="unanswered-report">
      <h2>Unanswered questions</h2>
      <p className="small muted">
        Add a custom Q&A answer in one click. It joins the same knowledge index.
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <p>{item.content}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusyId(item.id);
                setError("");
                const form = new FormData(e.currentTarget);
                try {
                  const response = await fetch(
                    `/api/shops/${slug}/knowledge`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        kind: "qa",
                        title: item.content.slice(0, 160),
                        content: String(form.get("answer") || ""),
                      }),
                    },
                  );
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error);
                  router.refresh();
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : "Could not save Q&A.",
                  );
                } finally {
                  setBusyId(null);
                }
              }}
            >
              <label className="sr-only" htmlFor={`answer-${item.id}`}>
                Your answer
              </label>
              <textarea
                id={`answer-${item.id}`}
                name="answer"
                required
                maxLength={4000}
                placeholder="Write the answer from your shop…"
              />
              <button className="btn secondary" disabled={busyId === item.id}>
                {busyId === item.id ? "Saving…" : "Add as Q&A"}
              </button>
            </form>
          </li>
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
