"use client";
import { useState } from "react";
import Link from "next/link";
import { Arrow } from "./brand";

type GradeResult = {
  site_url: string;
  name: string;
  grade: { score: number; letter: string };
  learned: {
    pagesCount: number;
    productsCount: number;
    found: string[];
    missing: string[];
  };
  queued_more?: number;
  js_heavy: boolean;
  js_note: string | null;
  trust: {
    total: number;
    known_total: number;
    known_passed: number;
    unknown_total: number;
    unknown_passed: number;
    made_up: number;
    samples?: Array<{
      q: string;
      expectUnknown: boolean;
      passed: boolean;
      preview: string;
      sourceTitle?: string;
    }>;
  };
  sample?: boolean;
};

export function GraderTool() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<GradeResult | null>(null);

  async function runGrade(payload: { url?: string; sample?: boolean }) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/grader", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not grade that URL.");
      setResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not grade that URL.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grader-wrap">
      <form
        className="grader-form"
        onSubmit={(e) => {
          e.preventDefault();
          void runGrade({ url });
        }}
      >
        <label className="sr-only" htmlFor="grader-url">
          Your online shop URL
        </label>
        <input
          id="grader-url"
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-shop.com"
          required
          disabled={busy}
        />
        <button className="btn" type="submit" disabled={busy || !url.trim()}>
          {busy ? "Checking store…" : "Grade my store"}
        </button>
        <button
          className="btn secondary"
          type="button"
          disabled={busy}
          onClick={() => void runGrade({ sample: true })}
        >
          Try Northbank Coffee sample
        </button>
      </form>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {!result && !busy ? (
        <section className="grader-what" aria-labelledby="grader-what-title">
          <h2 id="grader-what-title">What the report shows</h2>
          <ul>
            <li>
              <strong>A grade out of 100</strong>
              <span>How well a chatbot could answer from your pages alone.</span>
            </li>
            <li>
              <strong>Pages and products read</strong>
              <span>What a first read of your public site finds.</span>
            </li>
            <li>
              <strong>A trust check</strong>
              <span>Real questions answered with quotes, and how many answers were made up.</span>
            </li>
            <li>
              <strong>Policies found or missing</strong>
              <span>Shipping, returns, contact and more, so you know what to add.</span>
            </li>
          </ul>
        </section>
      ) : null}

      {result ? (
        <section className="grader-card" aria-label="Store trust grade report">
          <div className="grader-card-head">
            <div>
              <p className="small muted">
                {result.sample ? "Sample store report" : "Live store check"}: {result.site_url}
              </p>
              <h2>{result.name}</h2>
            </div>
            <div className="grader-badge" aria-label={`Grade ${result.grade.letter}`}>
              <strong>{result.grade.letter}</strong>
              <span>{result.grade.score}/100</span>
            </div>
          </div>

          <div className="grader-metrics">
            <div>
              <p className="small muted">Pages read (initial sample)</p>
              <p className="grader-num">
                {result.learned.pagesCount}
                {result.queued_more ? ` (+${result.queued_more} found)` : ""}
              </p>
            </div>
            <div>
              <p className="small muted">Products captured</p>
              <p className="grader-num">{result.learned.productsCount.toLocaleString("en-GB")}</p>
            </div>
            <div>
              <p className="small muted">Made-up answers</p>
              <p className="grader-num">{result.trust.made_up}</p>
            </div>
          </div>

          <div className="grader-details">
            <p>
              <strong>Trust check:</strong> {result.trust.known_passed} of {result.trust.known_total}{" "}
              store questions answered with verbatim sources, {result.trust.unknown_passed} of{" "}
              {result.trust.unknown_total} unanswerable questions honestly declined, and{" "}
              <strong>{result.trust.made_up} made up</strong>.
            </p>
            {result.learned.found.length || result.learned.missing.length ? (
              <div className="grader-pills" aria-label="Policy and page coverage">
                {result.learned.found.map((item) => (
                  <span key={`found-${item}`} className="grader-pill is-found">
                    Found: {item}
                  </span>
                ))}
                {result.learned.missing.map((item) => (
                  <span key={`missing-${item}`} className="grader-pill is-missing">
                    Missing: {item}
                  </span>
                ))}
              </div>
            ) : null}
            {result.trust.samples?.length ? (
              <details className="grader-proof">
                <summary>
                  Inspect {result.trust.samples.length} verified check samples
                </summary>
                <ul className="grader-proof-list">
                  {result.trust.samples.map((s) => (
                    <li key={s.q} className="grader-proof-item">
                      <div className="grader-proof-q">
                        <span>{s.q}</span>
                        <span className={`grader-proof-tag${s.passed ? " is-pass" : ""}`}>
                          {s.expectUnknown
                            ? s.passed
                              ? "Honestly declined"
                              : "Needs review"
                            : s.sourceTitle
                              ? `Source: ${s.sourceTitle}`
                              : "Verified"}
                        </span>
                      </div>
                      <p className="small muted">{s.preview}</p>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            {result.js_heavy && result.js_note ? (
              <p className="small error">{result.js_note}</p>
            ) : null}
          </div>

          <div className="grader-cta">
            <Link
              className="btn"
              href={
                result.sample
                  ? "/"
                  : `/?url=${encodeURIComponent(result.site_url)}`
              }
            >
              Build a grounded chatbot for this store
              <Arrow />
            </Link>
            <Link className="btn secondary" href="/vs/chatbase">
              Compare with Chatbase
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
