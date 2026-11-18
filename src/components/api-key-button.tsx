"use client";
import { useState } from "react";

export function ApiKeyButton({ slug }: { slug: string }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="field">
      <button
        className="btn secondary"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const response = await fetch(`/api/shops/${slug}/keys`, { method: "POST" });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Please try again.");
            setToken(result.token);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Creating…" : "Create API key"}
      </button>
      {token ? (
        <p className="small" role="status">
          Copy this key now. It will not be shown again: {token}
        </p>
      ) : null}
      {error ? (
        <p className="small" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
