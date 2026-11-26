"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function OwnerReply({ slug, conversationId }: { slug: string; conversationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="field"
      onSubmit={async (event) => {
        event.preventDefault();
        const content = String(new FormData(event.currentTarget).get("content") || "");
        setBusy(true);
        setError("");
        try {
          const response = await fetch(
            `/api/shops/${slug}/conversations/${conversationId}/reply`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ content }),
            },
          );
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Please try again.");
          event.currentTarget.reset();
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="owner-reply">Reply as the shop</label>
      <textarea id="owner-reply" name="content" required maxLength={2000} rows={3} />
      <button className="btn secondary" type="submit" disabled={busy}>
        {busy ? "Sending…" : "Send reply"}
      </button>
      {error ? (
        <p className="small" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
