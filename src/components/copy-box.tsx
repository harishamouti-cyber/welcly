"use client";
import { useState } from "react";
import { Arrow } from "./brand";
import { Check } from "@phosphor-icons/react";

export function CopyBox({
  text,
  label = "Copy",
  openHref,
  variant = "block",
}: {
  text: string;
  label?: string;
  openHref?: string;
  variant?: "block" | "inline";
}) {
  const [status, setStatus] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
      window.setTimeout(() => setStatus(""), 1600);
    } catch {
      setStatus("Select and copy the text above.");
    }
  }

  if (variant === "inline") {
    return (
      <div className="copy-inline">
        <input
          className="copy-inline-input"
          readOnly
          value={text}
          aria-label={label}
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="copy-inline-actions">
          <button className="btn secondary" type="button" onClick={() => void copy()}>
            {status === "Copied" ? (
              <span className="copied">
                <Check size={14} weight="bold" aria-hidden="true" />
                Copied
              </span>
            ) : (
              status || "Copy"
            )}
          </button>
          {openHref ? (
            <a
              className="btn"
              href={openHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open
              <Arrow diagonal />
            </a>
          ) : null}
        </div>
        <span className="sr-only" role="status">
          {status}
        </span>
      </div>
    );
  }

  return (
    <div className="copy-box">
      <pre>
        <code>{text}</code>
      </pre>
      <button className="btn secondary" type="button" onClick={() => void copy()}>
        {status === "Copied" ? (
          <span className="copied">
            <Check size={14} weight="bold" aria-hidden="true" />
            Copied
          </span>
        ) : (
          status || label
        )}
      </button>
      <span className="sr-only" role="status">
        {status}
      </span>
    </div>
  );
}
