"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Owner settings for Shopify order lookup. The token is write-only: it is sent once and never shown again. */
export function OrderLookupPanel({
  slug,
  enabled,
  connected,
  domain,
  suggestedDomain,
  oauthReady = false,
  webhooksRegisteredAt = null,
}: {
  slug: string;
  enabled: boolean;
  connected: boolean;
  domain: string | null;
  suggestedDomain: string | null;
  oauthReady?: boolean;
  webhooksRegisteredAt?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [oauthDomain, setOauthDomain] = useState(domain || suggestedDomain || "");

  async function send(method: "PUT" | "DELETE", payload?: object) {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch(`/api/shops/${slug}/order-lookup`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus(
        method === "DELETE"
          ? "Disconnected. The token was deleted."
          : result.store
            ? `Connected to ${result.store}.`
            : result.enabled
              ? "Order lookup is on."
              : "Order lookup is off.",
      );
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="order-lookup" aria-labelledby="order-lookup-title">
      <h2 id="order-lookup-title">Shopify order status</h2>
      <p className="small muted">
        Visitors ask “where is my order?” and get the real status. They must enter the order number
        and the email on the order; a wrong pair gets the same reply as a missing order. Read-only.
      </p>
      {connected ? (
        <div className="order-lookup-state">
          <p>
            <strong>Connected</strong> to {domain}. Order lookup is {enabled ? "on" : "off"}.
            {webhooksRegisteredAt ? " Real-time product webhooks active." : ""}
          </p>
          <div className="order-lookup-actions">
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={() => void send("PUT", { enabled: !enabled })}
            >
              {enabled ? "Turn off" : "Turn on"}
            </button>
            <button className="btn secondary" type="button" disabled={busy} onClick={() => void send("DELETE")}>
              Disconnect
            </button>
          </div>
        </div>
      ) : (
        <div className="form-stack">
          {oauthReady ? (
            <div className="oauth-connect-box">
              <div className="field">
                <label htmlFor="shopify-oauth-domain">One-click Shopify OAuth connect</label>
                <input
                  id="shopify-oauth-domain"
                  value={oauthDomain}
                  onChange={(e) => setOauthDomain(e.target.value)}
                  placeholder="your-store.myshopify.com"
                />
              </div>
              <a
                className="btn"
                href={`/api/shops/${slug}/shopify/connect?domain=${encodeURIComponent(oauthDomain)}`}
              >
                Connect Shopify (OAuth)
              </a>
              <p className="small muted">
                Requests read-only order and product scopes and enables real-time price/stock sync webhooks.
              </p>
            </div>
          ) : null}
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              const ok = await send("PUT", {
                enabled: true,
                domain: String(data.get("domain") || ""),
                token: String(data.get("token") || ""),
              });
              if (ok) form.reset();
            }}
          >
            <ol className="small muted order-lookup-steps">
              <li>In Shopify admin: Settings › Apps and sales channels › Develop apps › Create an app.</li>
              <li>Under Admin API scopes, tick only <code>read_orders</code>, then install the app.</li>
              <li>Copy the Admin API access token and paste it below. Welcly stores it encrypted.</li>
            </ol>
            <div className="field">
              <label htmlFor="shopify-domain">Your myshopify.com address</label>
              <input
                id="shopify-domain"
                name="domain"
                required
                defaultValue={domain || suggestedDomain || ""}
                placeholder="your-store.myshopify.com"
              />
            </div>
            <div className="field">
              <label htmlFor="shopify-token">Admin API access token</label>
              <input id="shopify-token" name="token" type="password" required autoComplete="off" minLength={10} />
            </div>
            <button className="btn" disabled={busy}>
              {busy ? "Checking with Shopify…" : "Connect and turn on"}
            </button>
          </form>
        </div>
      )}
      {status && (
        <p className="success" role="status">
          {status}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
