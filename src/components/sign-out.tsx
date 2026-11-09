"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function SignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  return (
    <div>
      <button
        className="sign-out"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const response = await fetch("/api/auth/logout", {
              method: "POST",
            });
            if (!response.ok) throw new Error();
            router.replace("/login");
            router.refresh();
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error && (
        <p className="small" role="alert">
          Please try again.
        </p>
      )}
    </div>
  );
}
