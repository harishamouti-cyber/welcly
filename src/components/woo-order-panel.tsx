"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Owner settings for WooCommerce order lookup. The key is write-only: sent once, never shown again. */
export function WooOrderPanel({
  slug,
  connected,
  site,
  suggestedSite,
}: {
  slug: string;
  connected: boolean;
  site: string | null;
  suggestedSite: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function send(method: "PUT" | "DELETE", payload?: object) {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch(`/api/shops/${slug}/order-lookup/woo`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus(method === "DELETE" ? "Disconnected. The key was deleted." : "Connected. Order lookup is on.");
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
    <section className="order-lookup" aria-labelledby="woo-order-title">
      <h2 id="woo-order-title">WooCommerce order status</h2>
      <p className="small muted">
        For WordPress shops. Visitors give their order number and the email on the order and get the
        real status, plus tracking if you use the Shipment Tracking extension. A wrong pair gets the same
        reply as a missing order. Read-only.
      </p>
      {connected ? (
        <div className="order-lookup-state">
          <p>
            <strong>Connected</strong> to {site}.
          </p>
          <div className="order-lookup-actions">
            <button className="btn secondary" type="button" disabled={busy} onClick={() => void send("DELETE")}>
              Disconnect
            </button>
          </div>
        </div>
      ) : (
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const ok = await send("PUT", {
              site: String(data.get("site") || ""),
              key: String(data.get("key") || ""),
              secret: String(data.get("secret") || ""),
            });
            if (ok) form.reset();
          }}
        >
          <ol className="small muted order-lookup-steps">
            <li>In WordPress: WooCommerce › Settings › Advanced › REST API › Add key.</li>
            <li>Give it a name like Welcly, set Permissions to <strong>Read</strong>, then Generate API key.</li>
            <li>Paste the Consumer key and Consumer secret below. Welcly stores them encrypted.</li>
          </ol>
          <div className="field">
            <label htmlFor="woo-site">Your store address</label>
            <input id="woo-site" name="site" required defaultValue={site || suggestedSite} placeholder="https://yourshop.com" />
          </div>
          <div className="field">
            <label htmlFor="woo-key">Consumer key</label>
            <input id="woo-key" name="key" required autoComplete="off" placeholder="ck_…" />
          </div>
          <div className="field">
            <label htmlFor="woo-secret">Consumer secret</label>
            <input id="woo-secret" name="secret" type="password" required autoComplete="off" placeholder="cs_…" />
          </div>
          <button className="btn" disabled={busy}>
            {busy ? "Checking with your store…" : "Connect and turn on"}
          </button>
        </form>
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
