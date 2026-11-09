"use client";
import { useState } from "react";
export function CopyBox({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [status, setStatus] = useState("");
  return (
    <div className="copy-box">
      <pre>
        <code>{text}</code>
      </pre>
      <button
        className="btn secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setStatus("Copied");
          } catch {
            setStatus("Select and copy the text above.");
          }
        }}
      >
        {status || label}
      </button>
      <span className="sr-only" role="status">
        {status}
      </span>
    </div>
  );
}
