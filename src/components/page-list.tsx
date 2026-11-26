"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

function pathOf(url: string) {
  try {
    return new URL(url, "https://x.invalid").pathname;
  } catch {
    return url;
  }
}

type Row = { id: string; title: string; url: string; kind: string; chars: number };

/** Every page the chatbot read, with a way to leave one out. */
export function PageList({ slug, pages, excluded }: { slug: string; pages: Row[]; excluded: string[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const shown = pages.filter((p) =>
    `${p.title} ${p.url}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function exclude(row: Row) {
    setBusy(row.id);
    setStatus("");
    try {
      const response = await fetch(`/api/shops/${slug}/pages`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus(`“${row.title}” is left out now, and won’t be read again.`);
      router.refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not leave that page out.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="page-list" aria-labelledby="page-list-title">
      <div className="page-list-head">
        <div>
          <h2 id="page-list-title">Pages it reads</h2>
          <p className="small muted">
            {pages.length} public {pages.length === 1 ? "page" : "pages"}. Leave out anything that
            shouldn’t be used for answers, such as old offers or job posts.
          </p>
        </div>
        <label className="page-list-search">
          <span className="sr-only">Search pages</span>
          <input
            type="search"
            placeholder="Search pages"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <p className="small muted" role="status">
        {status}
      </p>
      {shown.length ? (
        <ul>
          {shown.map((p) => (
            <li key={p.id}>
              <span className="page-kind">{p.kind}</span>
              <div>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  {p.title}
                </a>
                <span className="small muted page-meta">
                  <span>{pathOf(p.url)}</span>
                  <span>{p.chars.toLocaleString("en-GB")} characters</span>
                </span>
              </div>
              <button
                type="button"
                className="btn secondary"
                disabled={busy === p.id}
                aria-label={`Leave out ${p.title}`}
                onClick={() => void exclude(p)}
              >
                {busy === p.id ? "Leaving out…" : "Leave out"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">{pages.length ? "No page matches that search." : "No pages read yet."}</p>
      )}
      {excluded.length > 0 && (
        <details className="page-list-excluded">
          <summary>Left out ({excluded.length})</summary>
          <p className="small muted">
            These paths are skipped on every read. Remove them under Settings to read them again.
          </p>
          <ul>
            {excluded.map((path) => (
              <li key={path}>
                <code>{path}</code>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
