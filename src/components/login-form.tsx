"use client";
import { useState } from "react";
import { Arrow } from "./brand";
import { track } from "./analytics";
export function LoginForm({ next = "/dashboard", claimName }: { next?: string; claimName?: string }) {
  const [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), next }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSent(true);
      track(claimName ? "claim-link-sent" : "sign-in-link-sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return sent ? (
    <div className="login-sent" role="status">
      <h2>Check your inbox.</h2>
      <p>
        We sent a sign-in link. Open it in this browser to return to your
        chatbot.
      </p>
      <button className="text-link" onClick={() => setSent(false)}>
        Use another email
      </button>
    </div>
  ) : (
    <form className="form-stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="owner-email">Your email</label>
        <input
          id="owner-email"
          name="email"
          type="email"
          placeholder="you@your-shop.com"
          required
          maxLength={254}
          autoComplete="email"
          spellCheck={false}
        />
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Sending your link…" : claimName ? `Claim ${claimName}` : "Send me a sign-in link"}
        {!busy && <Arrow />}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="small muted">
        One link to your chatbot. No password to remember.
      </p>
    </form>
  );
}
