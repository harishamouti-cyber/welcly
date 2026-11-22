"use client";
import { useState } from "react";

/** Turns a real visitor question into an answer test, so it is checked after every re-read. */
export function SaveAsTest({ slug, question }: { slug: string; question: string }) {
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  if (state === "saved")
    return (
      <p className="fix-answer-done small" role="status">
        Saved as an answer test.
      </p>
    );
  return (
    <div className="save-test">
      <button
        type="button"
        className="text-button"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          try {
            const response = await fetch(`/api/shops/${slug}/tests`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ question: question.slice(0, 300), expect: "", expect_unknown: false }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            setState("saved");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save the test.");
            setState("error");
          }
        }}
      >
        {state === "busy" ? "Saving…" : "Save as answer test"}
      </button>
      {state === "error" && (
        <p className="error small" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
