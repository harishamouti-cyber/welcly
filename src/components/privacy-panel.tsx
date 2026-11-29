"use client";
import { useState } from "react";

export function PrivacyPanel({ slug }: { slug: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function eraseVisitor(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const response = await fetch(`/api/shops/${slug}/privacy`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not erase visitor data.");
      setEmail("");
      setStatus(
        `Erased ${json.removed_leads} lead(s) and ${json.removed_conversations} conversation(s) for that email.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not erase visitor data.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="order-lookup" aria-labelledby="privacy-controls-title">
      <h2 id="privacy-controls-title">Privacy &amp; GDPR data controls</h2>
      <p className="small muted">
        Export all stored pages, conversations, knowledge, and leads as JSON, or erase a
        specific shopper&apos;s records on request.
      </p>
      <div className="order-lookup-actions">
        <a
          className="btn secondary"
          href={`/api/shops/${slug}/privacy`}
          download={`welcly-${slug}-export.json`}
        >
          Export shop data (JSON)
        </a>
      </div>
      <form className="form-stack" onSubmit={eraseVisitor}>
        <div className="field">
          <label htmlFor="gdpr-erase-email">Erase visitor data by email</label>
          <input
            id="gdpr-erase-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="shopper@example.com"
            required
          />
        </div>
        <button className="btn secondary" type="submit" disabled={busy || !email.trim()}>
          {busy ? "Erasing…" : "Erase shopper records"}
        </button>
      </form>
      {status ? (
        <p className="success" role="status">
          {status}
        </p>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
