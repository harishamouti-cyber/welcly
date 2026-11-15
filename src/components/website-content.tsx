"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Arrow } from "./brand";
import { PASTED_MAX } from "@/lib/types";
export function WebsiteContent({
  slug,
  siteUrl,
  initialPasted,
}: {
  slug: string;
  siteUrl: string;
  initialPasted: string;
}) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState("");
  const [refreshErr, setRefreshErr] = useState("");
  async function refresh() {
    setRefreshing(true);
    setRefreshMsg("");
    setRefreshErr("");
    try {
      const res = await fetch("/api/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, url: siteUrl, allowed: true }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setRefreshMsg(
        `Re-read ${result.pages} page${result.pages === 1 ? "" : "s"} from your site.`,
      );
      router.refresh();
    } catch (e) {
      setRefreshErr(
        e instanceof Error ? e.message : "Your site could not be read again.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  const [content, setContent] = useState(initialPasted);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  async function savePaste(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setSaveErr("");
    try {
      const res = await fetch(`/api/shops/${slug}/content`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setSaved(true);
    } catch (err) {
      setSaveErr(
        err instanceof Error ? err.message : "Your content could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="content-tools" aria-label="Your website content">
      <div className="content-tool">
        <h2>Re-read your website</h2>
        <p className="small muted">
          Changed your hours, shipping, or a page? Have your clerk read your
          site again. It keeps anything you’ve pasted or noted below.
        </p>
        <button
          className="btn"
          type="button"
          onClick={refresh}
          disabled={refreshing}
        >
          {refreshing ? "Reading your pages…" : "Refresh my clerk"}
          {!refreshing && <Arrow />}
        </button>
        {refreshMsg && (
          <p className="success" role="status">
            {refreshMsg}
          </p>
        )}
        {refreshErr && (
          <p className="error" role="alert">
            {refreshErr}
          </p>
        )}
      </div>
      <form className="content-tool owner-notes" onSubmit={savePaste}>
        <h2>Paste your content</h2>
        <p className="small muted">
          If your site blocks the reader, or it’s built so the words only appear
          in a browser, paste your FAQ or page text here. Your clerk quotes it
          like any other page — and still won’t make anything up.
        </p>
        <label htmlFor="pasted-content" className="owner-notes-label">
          Your website text
        </label>
        <textarea
          id="pasted-content"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setSaved(false);
          }}
          maxLength={PASTED_MAX}
          rows={10}
          placeholder="Paste your FAQ, shipping and returns, opening hours…"
        />
        <div className="owner-notes-foot">
          <span className="small muted">
            {content.length.toLocaleString()}/{PASTED_MAX.toLocaleString()}
          </span>
          <button className="btn" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save content"}
            {!saving && <Arrow />}
          </button>
        </div>
        {saved && (
          <p className="small owner-notes-ok" role="status">
            Saved. Your clerk can use it now.
          </p>
        )}
        {saveErr && (
          <p className="error" role="alert">
            {saveErr}
          </p>
        )}
      </form>
    </section>
  );
}
