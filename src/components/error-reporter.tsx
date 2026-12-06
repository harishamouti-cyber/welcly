"use client";
import { useEffect } from "react";

/** Noise that is not Welcly's fault: browser extensions, cross-origin scripts, layout warnings. */
const IGNORE = /ResizeObserver loop|^Script error\.?$|chrome-extension:|moz-extension:|safari-extension:|Non-Error promise rejection/i;
let sent = 0;
const seen = new Set<string>();

/** Sends one browser error to /api/client-error (at most 3 per page, each once). */
export function reportClientError(error: unknown, digest?: string) {
  const e = error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error");
  const text = `${e.message}\n${e.stack || ""}`;
  if (!e.message || IGNORE.test(text) || sent >= 3 || seen.has(e.message)) return;
  seen.add(e.message);
  sent++;
  const payload = JSON.stringify({
    message: e.message.slice(0, 2000),
    name: e.name,
    stack: e.stack?.slice(0, 6000),
    path: window.location.pathname,
    digest,
  });
  try {
    void fetch("/api/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* reporting must never break the page */
  }
}

/** Catches errors that no error page sees: event handlers, timers and promises. */
export function ErrorReporter() {
  useEffect(() => {
    const onError = (ev: ErrorEvent) => reportClientError(ev.error || ev.message);
    const onRejection = (ev: PromiseRejectionEvent) => reportClientError(ev.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
