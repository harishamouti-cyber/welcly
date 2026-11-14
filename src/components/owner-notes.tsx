"use client";
import { useState } from "react";
import { Arrow } from "./brand";
import { OWNER_NOTES_MAX } from "@/lib/types";
export function OwnerNotes({
  slug,
  initial,
}: {
  slug: string;
  initial: string;
}) {
  const [notes, setNotes] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch(`/api/shops/${slug}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your notes could not be saved.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="owner-notes" onSubmit={save}>
      <label htmlFor="owner-notes-field" className="owner-notes-label">
        A fact your clerk can quote
      </label>
      <textarea
        id="owner-notes-field"
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
          setSaved(false);
        }}
        maxLength={OWNER_NOTES_MAX}
        rows={6}
        placeholder={
          "We gift wrap for free.\nWe restock the Forest tote every Monday.\nWe’re closed on bank holidays."
        }
      />
      <div className="owner-notes-foot">
        <span className="small muted">
          One fact per line. Your clerk quotes these just like a page on your
          site. {notes.length}/{OWNER_NOTES_MAX}
        </span>
        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save answers"}
          {!saving && <Arrow />}
        </button>
      </div>
      {saved && (
        <p className="small owner-notes-ok" role="status">
          Saved. Your clerk can use these now.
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
