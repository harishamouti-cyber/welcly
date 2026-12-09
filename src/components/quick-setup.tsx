"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CHATBOT_TONES, type ChatbotTone } from "@/lib/types";

const TONE_HINT: Record<ChatbotTone, string> = {
  friendly: "Warm, like a good shop assistant",
  professional: "Polite and to the point",
  playful: "Light, with a little personality",
  concise: "As short as possible",
};

/** First run: the three questions that make the chatbot yours, answered right on Home. */
export function QuickSetup({
  slug,
  botName,
  tone,
  leadsOn,
}: {
  slug: string;
  botName: string;
  tone: ChatbotTone;
  leadsOn: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="quick-setup"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          const response = await fetch(`/api/shops/${slug}/settings`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bot_name: String(form.get("bot_name") || "").trim() || "Mae",
              tone: form.get("tone") || "friendly",
              leads_enabled: form.get("leads") === "yes",
            }),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || "Could not save.");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save.");
          setBusy(false);
        }
      }}
    >
      <div className="field">
        <label htmlFor="qs-name">1. What should visitors call it?</label>
        <input id="qs-name" name="bot_name" defaultValue={botName} maxLength={40} required />
      </div>
      <fieldset className="field">
        <legend>2. How should it sound?</legend>
        <div className="quick-setup-choices">
          {CHATBOT_TONES.map((t) => (
            <label key={t} className="quick-choice">
              <input type="radio" name="tone" value={t} defaultChecked={t === tone} />
              <span>
                <strong>{t[0].toUpperCase() + t.slice(1)}</strong>
                <span className="small muted">{TONE_HINT[t]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>3. When it can&apos;t answer, should it ask for an email so you can reply?</legend>
        <div className="quick-setup-choices is-two">
          <label className="quick-choice">
            <input type="radio" name="leads" value="yes" defaultChecked={leadsOn} />
            <span>
              <strong>Yes, ask for an email</strong>
              <span className="small muted">You get it under Leads</span>
            </span>
          </label>
          <label className="quick-choice">
            <input type="radio" name="leads" value="no" defaultChecked={!leadsOn} />
            <span>
              <strong>No, just say it doesn&apos;t know</strong>
              <span className="small muted">You can change this later</span>
            </span>
          </label>
        </div>
      </fieldset>
      <div className="quick-setup-actions">
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save and continue"}
        </button>
        <Link className="text-link small" href={`/dashboard/${slug}/settings`}>
          Colour, welcome message and more
        </Link>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
