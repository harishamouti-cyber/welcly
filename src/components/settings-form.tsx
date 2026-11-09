"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Shop } from "@/lib/types";
type Settings = Pick<
  Shop,
  | "slug"
  | "name"
  | "greeting"
  | "unknown_reply"
  | "notify_email"
  | "brand_color"
  | "visits_enabled"
>;
export function SettingsForm({ shop }: { shop: Settings }) {
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <form
      className="form-stack settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setStatus("");
        setError("");
        const form = new FormData(e.currentTarget);
        try {
          const response = await fetch(`/api/shops/${shop.slug}/settings`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(form)),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          setStatus("Your changes are saved.");
          router.refresh();
        } catch (e) {
          setError(e instanceof Error ? e.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="field">
        <label htmlFor="shop-name">Shop name</label>
        <input
          id="shop-name"
          name="name"
          defaultValue={shop.name}
          required
          maxLength={80}
        />
      </div>
      <div className="field">
        <label htmlFor="greeting">Welcome message</label>
        <textarea
          id="greeting"
          name="greeting"
          defaultValue={shop.greeting}
          required
          maxLength={300}
        />
      </div>
      <div className="field">
        <label htmlFor="unknown">When the answer is not on your website</label>
        <textarea
          id="unknown"
          name="unknown_reply"
          defaultValue={shop.unknown_reply}
          required
          maxLength={300}
        />
      </div>
      <div className="field">
        <label htmlFor="brand-color">Clerk color</label>
        <input
          className="color-input"
          id="brand-color"
          name="brand_color"
          type="color"
          defaultValue={shop.brand_color}
        />
      </div>
      <div className="field">
        <input type="hidden" name="visits_enabled" value="false" />
        <label className="consent" htmlFor="visits-enabled">
          <input
            id="visits-enabled"
            name="visits_enabled"
            type="checkbox"
            value="true"
            defaultChecked={shop.visits_enabled}
          />
          <span>Let visitors request a visit</span>
        </label>
        <p className="small muted">
          Welcly saves their email and a preferred time. It does not hold a
          calendar or confirm the booking.
        </p>
      </div>
      <div className="field">
        <label htmlFor="notify-email">Send visitor emails to</label>
        <input
          id="notify-email"
          name="notify_email"
          type="email"
          defaultValue={shop.notify_email || ""}
          placeholder="you@your-shop.com"
          maxLength={254}
        />
        <p className="small muted">
          Your visitor emails also appear in the list at your counter.
        </p>
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Saving…" : "Save changes"}
      </button>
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
    </form>
  );
}
