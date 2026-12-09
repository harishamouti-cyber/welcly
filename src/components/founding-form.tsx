"use client";
import { useState } from "react";

/** Pricing page: apply to be one of the first shops set up by hand. */
export function FoundingForm() {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  if (state === "sent")
    return (
      <p className="founding-sent" role="status">
        Thanks. We&apos;ll reply by email soon.
      </p>
    );
  return (
    <form
      className="founding-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setState("busy");
        setError("");
        try {
          const r = await fetch("/api/founding", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              site: f.get("site"),
              email: f.get("email"),
              note: f.get("note") || "",
              company: f.get("company") || "",
            }),
          });
          const res = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(res.error || "Please try again.");
          setState("sent");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
          setState("idle");
        }
      }}
    >
      <div className="founding-fields">
        <label>
          <span>Your shop&apos;s website</span>
          <input name="site" type="text" inputMode="url" autoComplete="url" placeholder="yourshop.com" required maxLength={500} />
        </label>
        <label>
          <span>Your email</span>
          <input name="email" type="email" autoComplete="email" placeholder="you@yourshop.com" required maxLength={254} />
        </label>
      </div>
      <label>
        <span>What do shoppers ask you most? (optional)</span>
        <textarea name="note" rows={2} maxLength={1000} />
      </label>
      <label className="founding-trap" aria-hidden="true">
        Company
        <input name="company" tabIndex={-1} autoComplete="off" />
      </label>
      <button className="btn-h" disabled={state === "busy"}>
        {state === "busy" ? "Sending…" : "Apply as a founding shop"}
      </button>
      {error ? (
        <p className="founding-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
