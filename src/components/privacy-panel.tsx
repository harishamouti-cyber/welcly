"use client";
import { useState } from "react";

/**
 * Data protection controls for the shop owner: export everything, or erase one visitor on
 * request (GDPR / UK GDPR right to erasure), found by email or phone (WhatsApp included).
 */
export function PrivacyPanel({ slug }: { slug: string }) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function eraseVisitor(e: React.FormEvent) {
    e.preventDefault();
    if ((!email.trim() && !phone.trim()) || busy) return;
    const who = [email.trim(), phone.trim()].filter(Boolean).join(" and ");
    if (!window.confirm(`Permanently delete everything stored about ${who}? This can’t be undone.`)) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const response = await fetch(`/api/shops/${slug}/privacy`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(email.trim() ? { email: email.trim() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not erase visitor data.");
      setEmail("");
      setPhone("");
      const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
      setStatus(
        `Deleted ${n(json.removed_conversations, "conversation", "conversations")}, ${n(json.removed_messages ?? 0, "message", "messages")}, ${n(json.removed_leads, "lead", "leads")} and ${n(json.removed_bookings ?? 0, "booking", "bookings")}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not erase visitor data.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="order-lookup" aria-labelledby="privacy-controls-title">
      <h2 id="privacy-controls-title">Privacy and data requests</h2>
      <p className="small muted">
        Export everything this chatbot stores (pages, chats with every message, knowledge, leads,
        bookings), or delete one visitor’s data when they ask (GDPR right to erasure).
      </p>
      <div className="order-lookup-actions">
        <a className="btn secondary" href={`/api/shops/${slug}/privacy`} download={`welcly-${slug}-export.json`}>
          Export all data (JSON)
        </a>
      </div>
      <form className="form-stack" onSubmit={eraseVisitor}>
        <div className="field">
          <label htmlFor="gdpr-erase-email">Visitor’s email</label>
          <input
            id="gdpr-erase-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="shopper@example.com"
          />
        </div>
        <div className="field">
          <label htmlFor="gdpr-erase-phone">or phone / WhatsApp number</label>
          <input
            id="gdpr-erase-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+44 7700 900111"
          />
        </div>
        <p className="small muted">
          Deletes their chats and every message in them, any message where they typed that email or
          number, their leads and bookings.
        </p>
        <button className="btn secondary" type="submit" disabled={busy || (!email.trim() && !phone.trim())}>
          {busy ? "Deleting…" : "Delete this visitor’s data"}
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
