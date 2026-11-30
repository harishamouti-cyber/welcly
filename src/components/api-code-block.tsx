"use client";
import { useState } from "react";

export function ApiCodeBlock({
  code,
  caption,
}: {
  code: string;
  caption?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="api-code-wrap">
      <div className="api-code-head">
        <span>{caption || "Example"}</span>
        <button type="button" className="api-copy-btn" onClick={() => void onCopy()}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="api-code">
        <code>{code}</code>
      </pre>
    </div>
  );
}
