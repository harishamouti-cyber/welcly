"use client";
import { useState } from "react";
import type { Shop } from "@/lib/types";

/** `open` is true only when a payment provider is configured; until then nothing can be bought. */
export function BillingPanel({ shop, open }: { shop: Shop; open: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = shop.plan === "pro" && shop.plan_status === "active";
  const [email, setEmail] = useState(shop.notify_email || "");
  const [asked, setAsked] = useState(false);

  return (
    <section className="billing-panel">
      <div>
        <p className="small muted">One shop account. Up to three chatbots.</p>
        <h2>$24 / month</h2>
        <ul>
          <li>Up to 3 chatbots, one per site or location</li>
          <li>1,000 messages a month across all your chatbots</li>
          <li>Public link + embed widget</li>
          <li>Visitor emails and human handoff</li>
          <li>Hide the Powered by Welcly link on the paid plan</li>
        </ul>
        <p className="small muted">
          {active
            ? "Pro is active on this chatbot."
            : open
              ? "You’re on the Free plan."
              : "You’re on the Free plan. Paid plans aren’t open yet; everything here works on Free until then."}
        </p>
      </div>
      {!open && !active ? (
        asked ? (
          <p className="small" role="status">
            Thanks. We’ll email {email} when paid plans open. Nothing changes on Free until you choose.
          </p>
        ) : (
          <form
            className="billing-notify"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setMessage("");
              try {
                const response = await fetch("/api/founding", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ site: shop.site_url, email, note: `Billing page: tell me when paid plans open (${shop.slug})` }),
                });
                const result = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(result.error || "Could not save.");
                setAsked(true);
              } catch (err) {
                setMessage(err instanceof Error ? err.message : "Could not save.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <label htmlFor="billing-notify-email" className="small">
              Tell me when paid plans open
            </label>
            <div className="billing-notify-row">
              <input
                id="billing-notify-email"
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourshop.com"
                autoComplete="email"
              />
              <button className="btn secondary" disabled={busy}>
                {busy ? "Saving…" : "Tell me"}
              </button>
            </div>
          </form>
        )
      ) : (
        <button
          className="btn"
          type="button"
          disabled={busy || active}
          onClick={async () => {
            setBusy(true);
            setMessage("");
            try {
              const response = await fetch("/api/billing/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug: shop.slug }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              if (result.url) {
                window.location.href = result.url;
                return;
              }
              setMessage(result.message || "Paid plans aren’t open yet.");
            } catch (e) {
              setMessage(
                e instanceof Error ? e.message : "Checkout could not start.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {active ? "You’re on Pro" : busy ? "Opening…" : "Start checkout"}
        </button>
      )}
      {message && <p className="small muted">{message}</p>}
    </section>
  );
}
