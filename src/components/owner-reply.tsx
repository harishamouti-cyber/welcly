"use client";
import { useRef, useState } from "react";
import { SavedReplies } from "./saved-replies";
import { useRouter } from "next/navigation";

/**
 * Reply as the shop. The reply shows up live in the visitor's chat window if it is still open.
 * Optionally it is also emailed to them (when they left an email), and saved as the chatbot's
 * answer to their question for next time.
 */
export function OwnerReply({
  slug,
  conversationId,
  handoffEmail = null,
  savedReplies,
}: {
  slug: string;
  conversationId: string;
  handoffEmail?: string | null;
  savedReplies?: string[];
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  return (
    <form
      className="field owner-reply"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget; // React clears currentTarget after the first await
        const data = new FormData(form);
        const content = String(data.get("content") || "");
        setBusy(true);
        setError("");
        setStatus("");
        try {
          const response = await fetch(`/api/shops/${slug}/conversations/${conversationId}/reply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content,
              send_email: Boolean(handoffEmail) && data.get("email") === "on",
              save_to_knowledge: data.get("save") === "on",
            }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Please try again.");
          form.reset();
          setStatus(
            (result.translated_to ? `Translated to ${result.translated_to}. ` : "") +
            (result.email_status === "sent"
              ? `Sent, and emailed to ${handoffEmail}.`
              : result.email_status === "failed" || result.email_status === "unconfigured"
                ? "Sent to the chat. The email could not be sent."
                : "Sent."),
          );
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="owner-reply">Reply as the shop</label>
      <SavedReplies
        replies={savedReplies}
        onPick={(text) => {
          if (box.current) {
            box.current.value = text;
            box.current.focus();
          }
        }}
      />
      <textarea ref={box} id="owner-reply" name="content" required maxLength={2000} rows={3} />
      {handoffEmail ? (
        <label className="check small">
          <input type="checkbox" name="email" defaultChecked /> Also email it to {handoffEmail}
        </label>
      ) : null}
      <label className="check small">
        <input type="checkbox" name="save" /> Save as the chatbot’s answer to this question
      </label>
      <button className="btn secondary" type="submit" disabled={busy}>
        {busy ? "Sending…" : "Send reply"}
      </button>
      {status ? (
        <p className="small success" role="status">
          {status}
        </p>
      ) : null}
      {error ? (
        <p className="small error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
