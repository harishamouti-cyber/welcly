"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function KnowledgeImport({ slug }: { slug: string }) {
  const router = useRouter();
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRaw(text.slice(0, 80_000));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!raw.trim() || busy) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const res = await fetch(`/api/shops/${slug}/knowledge/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import failed.");
      setRaw("");
      setStatus(
        `Imported ${json.imported} Q&A ${json.imported === 1 ? "pair" : "pairs"}. Cited as From the shop team.`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="studio-card" aria-labelledby="bulk-import-title">
      <h2 id="bulk-import-title">Switch from Chatbase, Tidio, or Gorgias</h2>
      <p className="small muted">
        Upload or paste up to 50 Q&amp;A pairs as CSV (<code>question,answer</code>) or{" "}
        <code>Q: / A:</code> blocks. Every imported answer is cited as{" "}
        <strong>From the shop team</strong>.
      </p>
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <span className="small muted">Have a file? Load it, check it below, then import.</span>
          <label className="btn secondary knowledge-upload-btn knowledge-import-file">
            Load a .csv or .txt file
            <input
              id="qa-csv-file"
              className="sr-only"
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              onChange={onFile}
            />
          </label>
        </div>
        <div className="field">
          <label htmlFor="qa-csv-raw">Or paste Q&amp;A pairs</label>
          <textarea
            id="qa-csv-raw"
            rows={5}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={
              'question,answer\n"Do you gift wrap?","Yes, complimentary gift wrap is available at checkout."'
            }
          />
        </div>
        <button className="btn secondary" type="submit" disabled={busy || !raw.trim()}>
          {busy ? "Importing…" : "Import Q&A pairs"}
        </button>
        {status ? (
          <p className="success" role="status">
            {status}
          </p>
        ) : null}
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </section>
  );
}
