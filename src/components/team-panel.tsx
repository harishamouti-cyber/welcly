"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ShopMember } from "@/lib/types";

export function TeamPanel({
  slug,
  members,
  claimed,
}: {
  slug: string;
  members: ShopMember[];
  /** False for an unclaimed draft: invites need an owner first. */
  claimed: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  return (
    <div className="team-panel">
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const formEl = e.currentTarget; // React clears currentTarget after the first await
          const form = new FormData(formEl);
          try {
            const response = await fetch(`/api/shops/${slug}/members`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: form.get("email") }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            formEl.reset();
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Invite failed.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="member-email">Invite by email</label>
          <input
            id="member-email"
            name="email"
            type="email"
            required
            maxLength={254}
            placeholder="teammate@your-shop.com"
          />
        </div>
        <button className="btn" disabled={busy}>
          {busy ? "Inviting…" : "Send invite"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <section aria-labelledby="team-access-title">
        <h2 id="team-access-title">Who has access</h2>
        <ul className="team-list">
          <li>
            <span>You</span>
            <span className="small muted">{claimed ? "Owner" : "Owner (draft, not claimed yet)"}</span>
          </li>
          {members
            .filter((m) => m.role !== "owner")
            .map((m) => (
              <li key={m.id}>
                <span>{m.email}</span>
                <span className="small muted">
                  {m.accepted_at
                    ? "Can open the dashboard"
                    : `Invited ${new Date(m.invited_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}, not signed in yet`}
                </span>
                <button
                  type="button"
                  className="btn secondary"
                  aria-label={`Remove ${m.email}`}
                  onClick={async () => {
                    await fetch(`/api/shops/${slug}/members`, {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: m.id }),
                    });
                    router.refresh();
                  }}
                >
                  {m.accepted_at ? "Remove" : "Cancel invite"}
                </button>
              </li>
            ))}
        </ul>
        {members.every((m) => m.role === "owner") ? (
          <p className="small muted">Just you for now. Invite someone above and they appear here.</p>
        ) : null}
      </section>
    </div>
  );
}
