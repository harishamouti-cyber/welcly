"use client";
import { useState } from "react";
import Link from "next/link";
import { Arrow } from "./brand";

type Result = {
  site_url: string;
  name: string;
  score: number;
  passed?: number;
  total?: number;
  checks: Array<{
    id: string;
    label: string;
    ok: boolean;
    fix: string;
  }>;
};

/** The public "Can ChatGPT find your shop?" form and its report. */
export function AiCheckTool() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const json = await response.json();
      if (!response.ok)
        throw new Error(json.error || "Could not check that website.");
      setResult(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not check that website.",
      );
    } finally {
      setBusy(false);
    }
  }

  const todo = result?.checks.filter((c) => !c.ok) || [];
  const verdict = !result
    ? ""
    : result.score >= 80
      ? "AI assistants can read your shop well."
      : result.score >= 50
        ? "AI assistants can read some of your shop, with gaps."
        : "AI assistants will struggle to recommend your shop.";

  return (
    <div className="grader-wrap">
      <form
        className="grader-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label className="sr-only" htmlFor="ai-check-url">
          Your website
        </label>
        <input
          id="ai-check-url"
          type="text"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-shop.com"
          required
          disabled={busy}
        />
        <button className="btn" type="submit" disabled={busy || !url.trim()}>
          {busy ? "Checking…" : "Check my shop"}
        </button>
      </form>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <div aria-live="polite">
        {result ? (
          <section className="grader-card" aria-label="AI readiness report">
            <div className="grader-card-head">
              <div>
                <p className="small muted">{result.site_url}</p>
                <h2>{result.name}</h2>
                <p>{verdict}</p>
              </div>
              <div
                className="grader-badge"
                aria-label={`${result.passed ?? result.checks.filter((c) => c.ok).length} of ${result.total ?? result.checks.length} checks passed`}
              >
                <strong>{result.passed ?? result.checks.filter((c) => c.ok).length}</strong>
                <span>of {result.total ?? result.checks.length} checks</span>
              </div>
            </div>
            <ul className="ai-checks">
              {result.checks.map((c) => (
                <li key={c.id} className={c.ok ? "is-ok" : "is-todo"}>
                  <span aria-hidden="true">{c.ok ? "✓" : "○"}</span>{" "}
                  <span>
                    <strong>{c.label}</strong>
                    <span className="sr-only">
                      {c.ok ? " (done)" : " (to do)"}
                    </span>
                    {c.ok ? null : (
                      <span className="small muted"> {c.fix}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <div className="grader-details">
              <p>
                {todo.length
                  ? `${todo.length} ${todo.length === 1 ? "thing" : "things"} to fix. `
                  : "Nothing to fix. "}
                Welcly writes and hosts an llms.txt summary and a product feed
                for your shop from your own pages, and keeps them up to date. It
                also puts a chatbot on your site that answers only from those
                pages.
              </p>
              <Link
                className="btn"
                href={`/?url=${encodeURIComponent(result.site_url)}#shop-url`}
              >
                Fix it with a free chatbot
                <Arrow />
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
