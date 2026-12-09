"use client";
import { useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";

/** A small "Copy" button for one value (a lead's email), with a moment of "Copied". */
export function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="copy-text"
      aria-label={copied ? "Copied" : label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          /* the address is still there to select */
        }
      }}
    >
      {copied ? (
        <span className="copied">
          <Check size={14} weight="bold" aria-hidden="true" />
          Copied
        </span>
      ) : (
        <>
          <Copy size={14} aria-hidden="true" />
          Copy
        </>
      )}
    </button>
  );
}
