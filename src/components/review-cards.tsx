"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Conflict } from "@/lib/conflicts";
import type { AnswerChange } from "@/lib/answer-changes";

/** "Two of your pages disagree": the same fact stated differently on different pages. */
export function ConflictsCard({
  conflicts,
  slug,
}: {
  conflicts: Conflict[];
  slug: string;
}) {
  if (!conflicts.length) return null;
  return (
    <section
      className="studio-card review-card"
      aria-labelledby="conflicts-title"
    >
      <div className="studio-card-head">
        <h2 id="conflicts-title">Two places on your site disagree</h2>
        <Link className="text-link" href={`/dashboard/${slug}/knowledge`}>
          Add the right answer
        </Link>
      </div>
      <p className="small muted">
        A shopper could be told either one. Fix the page that&apos;s wrong on
        your site, then resync. Or add the right answer in Knowledge, which is
        used first.
      </p>
      {conflicts.map((c) => (
        <div className="review-item" key={c.topic}>
          <h3>{c.topic}</h3>
          <ul>
            {c.values.map((v) => (
              <li key={v.value}>
                <strong>{v.value}</strong>
                <span className="small muted">
                  {" "}
                  on{" "}
                  {/^https?:/.test(v.url) ? (
                    <a href={v.url} target="_blank" rel="noopener noreferrer">
                      {v.page}
                    </a>
                  ) : (
                    v.page
                  )}
                </span>
                {v.quote ? <q>{v.quote}</q> : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const KIND: Record<AnswerChange["kind"], string> = {
  changed: "Changed",
  "now-answered": "Now answered",
  "no-longer-answered": "No longer answered",
};

/** Answers that changed when the site was last read, before and after, for the owner to check. */
export function AnswerChangesCard({
  changes,
  at,
  slug,
}: {
  changes: AnswerChange[];
  at?: string;
  slug: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!changes.length) return null;

  async function done() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/shops/${slug}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clear: "answer_changes" }),
      });
      if (!response.ok)
        throw new Error((await response.json()).error || "Could not save.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      setBusy(false);
    }
  }

  return (
    <section
      className="studio-card review-card"
      aria-labelledby="changes-title"
    >
      <div className="studio-card-head">
        <h2 id="changes-title">
          {changes.length === 1
            ? "An answer changed"
            : `${changes.length} answers changed`}
        </h2>
        {at ? (
          <span className="small muted">
            Site read{" "}
            {new Date(at).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
            })}
          </span>
        ) : null}
      </div>
      <p className="small muted">
        Your website changed, so these answers did too. Check they&apos;re
        right.
      </p>
      {changes.map((c) => (
        <div className="review-item" key={c.q}>
          <h3>
            {c.q} <span className="review-kind">{KIND[c.kind]}</span>
          </h3>
          <dl className="review-diff">
            <div>
              <dt>Before</dt>
              <dd>{c.before || "Not answered"}</dd>
            </div>
            <div>
              <dt>Now</dt>
              <dd>
                {c.after || "Not answered"}
                {c.after && c.source ? (
                  <span className="small muted"> From {c.source}</span>
                ) : null}
              </dd>
            </div>
          </dl>
        </div>
      ))}
      <div className="review-actions">
        <button
          className="btn"
          type="button"
          disabled={busy}
          onClick={() => void done()}
        >
          {busy ? "Saving…" : "They look right"}
        </button>
        <Link className="btn secondary" href={`/dashboard/${slug}/knowledge`}>
          Correct an answer
        </Link>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
