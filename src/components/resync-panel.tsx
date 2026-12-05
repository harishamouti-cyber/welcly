"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResyncPanel({
  slug,
  interval = "off",
  lastSynced,
}: {
  slug: string;
  interval?: "off" | "daily" | "weekly";
  lastSynced?: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [choice, setChoice] = useState(interval);
  const router = useRouter();

  async function resync() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch(`/api/shops/${slug}/resync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus("Resync started. Progress updates on Preview.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start re-crawl.");
    } finally {
      setBusy(false);
    }
  }

  async function saveInterval(next: "off" | "daily" | "weekly") {
    setChoice(next);
    try {
      const response = await fetch(`/api/shops/${slug}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resync_interval: next }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus(
        next === "off"
          ? "Automatic re-sync is off."
          : `Automatic ${next} re-sync is on.`,
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save schedule.");
    }
  }

  return (
    <section className="resync-panel">
      <div>
        <h2>Keep pages fresh</h2>
        <p className="small muted">
          Re-read the public website. Answers only use what was last synced.
          {lastSynced
            ? ` Last synced ${new Date(lastSynced).toLocaleString("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
              })}.`
            : ""}
        </p>
      </div>
      <div className="resync-actions">
        <button className="btn" type="button" disabled={busy} onClick={() => void resync()}>
          {busy ? "Starting…" : "Resync"}
        </button>
        <label className="resync-schedule">
          Automatic
          <select
            value={choice}
            onChange={(e) =>
              void saveInterval(e.target.value as "off" | "daily" | "weekly")
            }
          >
            <option value="off">Off</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </label>
      </div>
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
    </section>
  );
}
