"use client";
import Link from "next/link";
import { useEffect } from "react";
import { reportClientError } from "@/components/error-reporter";
export default function ErrorPage({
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
    <main id="main" className="simple-main wrap">
      <h1>A moment, please.</h1>
      <p>
        We couldn’t open this counter just now. Your connection or the service
        may need a moment.
      </p>
      <div className="error-actions">
        <button className="btn" onClick={reset}>
          Try again
        </button>
        <Link className="text-link" href="/">
          Back to Welcly
        </Link>
      </div>
    </main>
  );
}
