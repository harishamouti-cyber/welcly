"use client";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";

/** Danger zone on Settings: delete one chatbot after typing its name. Owner only. */
export function DeleteChatbot({ slug, name }: { slug: string; name: string }) {
  const router = useRouter();
  const id = useId();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = typed.trim() === name.trim();
  return (
    <section className="danger-zone" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Delete this chatbot</h2>
      <p>
        This removes {name}, its pages, conversations, leads and bookings, and stops the widget
        on your site. Your other chatbots stay. This cannot be undone.
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!ready || busy) return;
          setBusy(true);
          setError("");
          try {
            const response = await fetch(`/api/shops/${slug}`, { method: "DELETE" });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || "Please try again.");
            router.replace("/dashboard");
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Please try again.");
            setBusy(false);
          }
        }}
      >
        <label htmlFor={`${id}-confirm`}>
          Type <strong>{name}</strong> to confirm
        </label>
        <div className="danger-row">
          <input
            id={`${id}-confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          <button className="btn danger" type="submit" disabled={!ready || busy}>
            {busy ? "Deleting…" : "Delete chatbot"}
          </button>
        </div>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </section>
  );
}
