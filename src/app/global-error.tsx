"use client";
import Link from "next/link";
import { useEffect } from "react";
import { reportClientError } from "@/components/error-reporter";

/** The whole page failed, layout included: say so plainly and report it. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, error.digest);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "48px 24px", color: "#1D1D1F", background: "#FCFCFA" }}>
        <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Welcly couldn’t load this page.</h1>
        <p style={{ color: "#6E6E73", margin: "0 0 24px" }}>We’ve been told about it. Try again, or go back to the home page.</p>
        <button onClick={reset} style={{ font: "inherit", padding: "10px 16px", borderRadius: 10, border: 0, background: "#1D1D1F", color: "#FCFCFA", cursor: "pointer" }}>
          Try again
        </button>{" "}
        <Link href="/" style={{ color: "#2447D9", marginLeft: 12 }}>Home</Link>
      </body>
    </html>
  );
}
