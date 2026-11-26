"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteAccount() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div>
      <button
        className="sign-out"
        type="button"
        disabled={busy}
        onClick={async () => {
          if (
            !window.confirm(
              "Delete this account and the shops it owns? This cannot be undone.",
            )
          )
            return;
          setBusy(true);
          setError("");
          try {
            const response = await fetch("/api/auth/account", {
              method: "DELETE",
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Please try again.");
            router.replace("/");
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Please try again.");
            setBusy(false);
          }
        }}
      >
        {busy ? "Deleting…" : "Delete account"}
      </button>
      {error ? (
        <p className="small" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
