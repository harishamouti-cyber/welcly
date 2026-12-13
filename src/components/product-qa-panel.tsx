"use client";
import { useEffect, useState } from "react";
import { CopyBox } from "./copy-box";

type Item = { id: string; product_title: string; product_path: string; question: string; answer: string; status: "pending" | "approved" | "hidden"; asked: number };

/** Questions shoppers asked about products: approve the ones to show on each product page. */
export function ProductQaPanel({ slug }: { slug: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  // What the owner has typed, so "Show on product page" sends it along (no race with the blur save).
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch(`/api/shops/${slug}/product-qa?all=1`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j) => setItems(j.items || []))
      .catch(() => setItems([]));
  }, [slug]);

  async function save(item: Item, patch: Partial<Pick<Item, "status" | "answer">>) {
    setError("");
    const res = await fetch(`/api/shops/${slug}/product-qa`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, ...patch }),
    });
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error || "Could not save.");
    setItems((list) => (list || []).map((x) => (x.id === item.id ? { ...x, ...patch } : x)));
  }

  if (!items) return null;
  // Gaps first: questions the chatbot couldn't answer because the product's page doesn't say.
  const visible = items
    .filter((i) => i.status !== "hidden")
    .sort((a, b) => Number(Boolean(a.answer.trim())) - Number(Boolean(b.answer.trim())) || b.asked - a.asked);
  const gaps = visible.filter((i) => !i.answer.trim()).length;
  return (
    <section className="product-qa-panel" aria-labelledby="pqa-title">
      <h2 id="pqa-title">Questions on your product pages</h2>
      <p className="small muted">
        Questions shoppers asked about one product, with the chatbot’s answer. Approve the ones to show on that
        product’s page (emails and phone numbers are already removed). Then add this line to your product page
        template where the questions should appear:
      </p>
      <CopyBox text={`<div data-welcly-qa></div>`} label="Copy product page code" />
      {gaps ? (
        <p className="small">
          <strong>
            {gaps} {gaps === 1 ? "question" : "questions"} the product page doesn’t answer.
          </strong>{" "}
          Answer {gaps === 1 ? "it" : "them"} here, or add the detail to that product’s page on your site.
        </p>
      ) : null}
      {visible.length ? (
        <ul>
          {visible.map((i) => {
            const draft = (drafts[i.id] ?? i.answer).trim();
            return (
            <li key={i.id} className={`is-${i.status}`}>
              <p className="small muted">
                {i.product_title} · asked {i.asked} {i.asked === 1 ? "time" : "times"} ·{" "}
                {!i.answer.trim()
                  ? "not on the page yet"
                  : i.status === "approved"
                    ? "shown on the page"
                    : "waiting for you"}
              </p>
              <strong>{i.question}</strong>
              <textarea
                defaultValue={i.answer}
                rows={2}
                maxLength={600}
                placeholder={i.answer.trim() ? undefined : "Write the answer from your shop"}
                aria-label={`Answer to: ${i.question}`}
                onChange={(e) => setDrafts((d) => ({ ...d, [i.id]: e.target.value }))}
                onBlur={(e) =>
                  e.target.value.trim().length >= 2 &&
                  e.target.value.trim() !== i.answer &&
                  void save(i, { answer: e.target.value.trim() })
                }
              />
              <div className="faq-actions">
                {i.status !== "approved" ? (
                  <button
                    type="button"
                    className="btn secondary"
                    disabled={draft.length < 2}
                    onClick={() =>
                      void save(i, draft !== i.answer ? { status: "approved", answer: draft } : { status: "approved" })
                    }
                  >
                    Show on product page
                  </button>
                ) : (
                  <button type="button" className="btn secondary" onClick={() => void save(i, { status: "pending" })}>
                    Stop showing
                  </button>
                )}
                <button type="button" className="text-button" onClick={() => void save(i, { status: "hidden" })}>
                  Hide
                </button>
              </div>
            </li>
            );
          })}
        </ul>
      ) : (
        <p className="small muted">None yet. They appear here when shoppers ask about a specific product.</p>
      )}
      {error ? <p className="error" role="alert">{error}</p> : null}
    </section>
  );
}
