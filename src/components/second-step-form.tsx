"use client";
import { useState } from "react";
import { browserAuth } from "@/lib/supabase-browser";

/** The 6-digit code after the sign-in email, when two-step login is on. */
export function SecondStepForm({ next, supportEmail = null }: { next: string; supportEmail?: string | null }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = browserAuth();
    if (!supabase) return setError("Sign-in is not available right now.");
    setBusy(true);
    setError("");
    try {
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const factor = factors.totp.find((f) => f.status === "verified");
      if (!factor) {
        window.location.href = next; // nothing to verify any more
        return;
      }
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: factor.id,
        code: code.replace(/\s/g, ""),
      });
      if (verifyError) throw new Error("That code didn’t work. Check the time on your phone and try the newest code.");
      window.location.href = next;
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn’t work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="second-step-code">6-digit code</label>
        <input
          id="second-step-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Checking…" : "Continue"}
      </button>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="small muted">
        Lost your phone? Use the setup key you saved in a second app or password manager.
        {supportEmail ? (
          <>
            {" "}
            Or email <a href={`mailto:${supportEmail}`}>{supportEmail}</a> from this account’s address.
          </>
        ) : null}
      </p>
    </form>
  );
}
