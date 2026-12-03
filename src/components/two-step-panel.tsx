"use client";
import { useEffect, useState } from "react";
import { browserAuth } from "@/lib/supabase-browser";

type Setup = { factorId: string; qr: string; secret: string };

/**
 * Two-step login for the signed-in owner: an authenticator app code after the sign-in email.
 * Turning it on needs one correct code; after that Studio asks for a code at every new sign-in.
 */
export function TwoStepPanel({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const [state, setState] = useState<"loading" | "off" | "setup" | "on" | "unavailable">("loading");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = browserAuth();
      if (!supabase || !signedIn) return alive && setState("unavailable");
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (!alive) return;
      if (error) return setState("unavailable");
      const verified = data.totp.find((f) => f.status === "verified");
      setFactorId(verified?.id || null);
      setState(verified ? "on" : "off");
    })();
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const log = (action: string) =>
    fetch(`/api/shops/${slug}/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => {});

  async function start() {
    const supabase = browserAuth();
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      // Clear any half-finished setup first, so a new one can start.
      const { data: existing } = await supabase.auth.mfa.listFactors();
      for (const f of existing?.all || []) {
        if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Welcly ${new Date().toISOString().slice(0, 16)}`,
      });
      if (error || !data) throw error || new Error("Could not start.");
      setSetup({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
      setState("setup");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start two-step login.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    const supabase = browserAuth();
    if (!supabase || !setup) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: setup.factorId, code: code.replace(/\s/g, "") });
      if (error) throw new Error("That code didn’t work. Use the newest code from the app.");
      await log("security.2fa_on");
      setFactorId(setup.factorId);
      setSetup(null);
      setCode("");
      setState("on");
      setStatus("Two-step login is on. Studio will ask for a code at each new sign-in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn’t work.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    const supabase = browserAuth();
    if (!supabase || !factorId) return;
    if (!window.confirm("Turn off two-step login? Signing in will need only the email link.")) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      await log("security.2fa_off");
      setFactorId(null);
      setState("off");
      setStatus("Two-step login is off.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not turn it off.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  return (
    <section className="order-lookup" aria-labelledby="two-step-title">
      <h2 id="two-step-title">Two-step login</h2>
      <p className="small muted">
        After the sign-in email, also ask for a 6-digit code from an authenticator app (Google Authenticator,
        1Password, Microsoft Authenticator…). Someone with access to your inbox still can’t get in.
      </p>
      {state === "unavailable" ? (
        <p className="small">Save this chatbot with your email first (sign in), then you can turn this on.</p>
      ) : state === "on" ? (
        <p>
          <strong>On</strong> for your account.{" "}
          <button type="button" className="text-button" disabled={busy} onClick={() => void turnOff()}>
            Turn off
          </button>
        </p>
      ) : state === "setup" && setup ? (
        <form className="form-stack" onSubmit={confirm}>
          <ol className="small muted order-lookup-steps">
            <li>Open your authenticator app and scan this code.</li>
            <li>Also save the setup key below in a second place (a password manager), in case you lose your phone.</li>
            <li>Enter the 6-digit code the app shows.</li>
          </ol>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="two-step-qr" src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} />
          <p className="small">
            Setup key: <code>{setup.secret}</code>
          </p>
          <div className="field">
            <label htmlFor="two-step-code">6-digit code</label>
            <input
              id="two-step-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <button className="btn" disabled={busy}>
            {busy ? "Checking…" : "Turn on"}
          </button>
        </form>
      ) : (
        <button type="button" className="btn secondary" disabled={busy} onClick={() => void start()}>
          {busy ? "Starting…" : "Set up two-step login"}
        </button>
      )}
      {status ? <p className="success" role="status">{status}</p> : null}
      {error ? <p className="error" role="alert">{error}</p> : null}
    </section>
  );
}
