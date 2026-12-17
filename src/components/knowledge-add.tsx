"use client";
import { useState, type ReactNode } from "react";

type Tab = "write" | "upload" | "import";
const TABS: Array<[Tab, string]> = [
  ["write", "Write it"],
  ["upload", "Upload a file"],
  ["import", "Import Q&A pairs"],
];

/** One place to add knowledge: write it, upload a file, or import Q&A pairs from another tool. */
export function KnowledgeAdd({ write, upload, importer }: { write: ReactNode; upload: ReactNode; importer: ReactNode }) {
  const [tab, setTab] = useState<Tab>("write");
  return (
    <div className="knowledge-add" id="add-knowledge">
      <div className="knowledge-tabs" role="tablist" aria-label="Add knowledge">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`ktab-${id}`}
            aria-selected={tab === id}
            aria-controls={`kpanel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const i = TABS.findIndex(([t]) => t === tab);
              const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length][0];
              setTab(next);
              document.getElementById(`ktab-${next}`)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {TABS.map(([id]) => (
        <div key={id} role="tabpanel" id={`kpanel-${id}`} aria-labelledby={`ktab-${id}`} hidden={tab !== id}>
          {id === "write" ? write : id === "upload" ? upload : importer}
        </div>
      ))}
    </div>
  );
}
