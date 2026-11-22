"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AnswerTest } from "@/lib/answer-tests";

const SUGGESTIONS: { question: string; expect: string; unknown: boolean }[] = [
  { question: "What are your opening hours?", expect: "", unknown: false },
  { question: "Do you ship internationally?", expect: "", unknown: false },
  { question: "Do you sell laptops?", expect: "", unknown: true },
];

export function TestsPanel({ slug, tests }: { slug: string; tests: AnswerTest[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const [unknownMode, setUnknownMode] = useState(false);

  async function add(question: string, expect: string, expectUnknown: boolean) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/shops/${slug}/tests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, expect, expect_unknown: expectUnknown }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the test.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function runAll() {
    setRunning(true);
    setError("");
    setSummary("");
    try {
      const response = await fetch(`/api/shops/${slug}/tests/run`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSummary(`${result.passed} of ${result.total} passed.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the tests.");
    } finally {
      setRunning(false);
    }
  }

  const passed = tests.filter((t) => t.last_status === "pass").length;
  const ran = tests.filter((t) => t.last_status).length;

  return (
    <div className="tests-panel">
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const ok = await add(
            String(data.get("question") || ""),
            String(data.get("expect") || ""),
            unknownMode,
          );
          if (ok) {
            form.reset();
            setUnknownMode(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="test-question">A question a visitor might ask</label>
          <input id="test-question" name="question" required minLength={3} maxLength={300} />
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={unknownMode}
            onChange={(e) => setUnknownMode(e.target.checked)}
          />
          <span>The right answer is “I don’t know” (it isn’t on my site)</span>
        </label>
        {!unknownMode && (
          <div className="field">
            <label htmlFor="test-expect">The answer should contain (optional)</label>
            <input id="test-expect" name="expect" maxLength={200} placeholder="e.g. $89 or 30-day returns" />
            <p className="small muted">Leave it empty to pass on any answer from your pages.</p>
          </div>
        )}
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save test"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>

      <section className="tests-list" aria-labelledby="tests-title">
        <div className="tests-head">
          <h2 id="tests-title">
            Your tests{" "}
            {ran > 0 && (
              <span className={`tests-score${passed === ran ? " is-pass" : " is-fail"}`}>
                {passed}/{ran} passing
              </span>
            )}
          </h2>
          <button
            className="btn secondary"
            type="button"
            disabled={running || !tests.length}
            onClick={runAll}
          >
            {running ? "Running…" : "Run all tests"}
          </button>
        </div>
        <p className="small muted" role="status">
          {summary || "Tests run again on their own after every resync. They don’t use your monthly messages."}
        </p>
        {tests.length ? (
          <ul>
            {tests.map((t) => (
              <li key={t.id} className={t.last_status ? `is-${t.last_status}` : undefined}>
                <span className="tests-badge">
                  {t.last_status === "pass" ? "Pass" : t.last_status === "fail" ? "Fail" : "Not run"}
                </span>
                <div>
                  <strong>{t.question}</strong>
                  <p className="small muted">
                    {t.expect_unknown
                      ? "Should say it doesn’t know"
                      : t.expect
                        ? `Should mention “${t.expect}”`
                        : "Should answer from your pages"}
                  </p>
                  {t.last_answer && <p className="tests-answer">{t.last_answer}</p>}
                </div>
                <button
                  className="btn secondary"
                  type="button"
                  aria-label={`Remove test: ${t.question}`}
                  onClick={async () => {
                    await fetch(`/api/shops/${slug}/tests`, {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: t.id }),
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
          <div className="tests-empty">
            <p className="small muted">No tests yet. Start with one of these:</p>
            <div className="tests-suggest">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.question}
                  type="button"
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => void add(s.question, s.expect, s.unknown)}
                >
                  {s.question}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
