"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/** Upload a CSV of questions and answers, or a text file, into the chatbot's knowledge. */
export function KnowledgeUpload({ slug }: { slug: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    setStatus("");
    setError(false);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/shops/${slug}/knowledge/upload`, { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStatus(result.message);
      router.refresh();
    } catch (err) {
      setError(true);
      setStatus(err instanceof Error ? err.message : "Could not upload that file.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <section className="knowledge-upload" aria-labelledby="upload-title">
      <div>
        <h2 id="upload-title">Upload a file</h2>
        <p className="small muted">
          A PDF (a price list, menu or handbook, up to 200 pages), a .csv with two columns,
          question and answer, or a .txt or .md file. Up to 10 MB.
        </p>
      </div>
      <label className="btn secondary knowledge-upload-btn">
        {busy ? "Uploading…" : "Choose a file"}
        <input
          ref={input}
          className="sr-only"
          type="file"
          accept=".pdf,.csv,.txt,.md,application/pdf,text/csv,text/plain,text/markdown"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      <p className={`small ${error ? "error" : "muted"}`} role="status">
        {status}
      </p>
    </section>
  );
}
