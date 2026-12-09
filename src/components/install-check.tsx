"use client";
import { track } from "./analytics";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** "Is it on my site yet?" Turns green once the widget is found or has loaded on the site. */
export function InstallCheck({ slug, seenHost }: { slug: string; seenHost?: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [found, setFound] = useState(Boolean(seenHost));
  // The first time the widget is found in this visit: a short "you're live" moment, once.
  const [justLive, setJustLive] = useState(false);

  async function check() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/shops/${slug}/install-check`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (result.found && !found) setJustLive(true);
      setFound(Boolean(result.found));
      setMessage(result.message);
      if (result.found) {
        track("widget-live");
        router.refresh();
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not check your site.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`install-check${found ? " is-live" : ""}${justLive ? " just-live" : ""}`}>
      {justLive ? (
        <svg className="live-check" viewBox="0 0 52 52" width="44" height="44" aria-hidden="true">
          <circle cx="26" cy="26" r="24" />
          <path d="M15 27l7 7 15-16" />
        </svg>
      ) : null}
      <span className="install-dot" aria-hidden="true" />
      <div>
        <strong>{found ? `Live on ${seenHost || "your site"}` : "Not on your site yet"}</strong>
        <p className="small muted" role="status">
          {message ||
            (found
              ? "Visitors can ask it questions now."
              : "After you paste the line and publish, check here.")}
        </p>
      </div>
      <button type="button" className="btn secondary" disabled={busy} onClick={() => void check()}>
        {busy ? "Checking…" : found ? "Check again" : "Check my site"}
      </button>
    </div>
  );
}
