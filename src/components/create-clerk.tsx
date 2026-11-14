"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Arrow } from "./brand";
// F12 + F31: the clerk "reads" the site. Cosmetic reassurance while the
// real crawl runs; the paths are the kind of pages Welcly looks for.
const readPaths = ["/", "/shipping", "/returns", "/faq", "/about", "/contact"];
export function CreateClerk({ compact = false }: { compact?: boolean }) {
  const [url, setUrl] = useState(""),
    [allowed, setAllowed] = useState(false),
    [pending, setPending] = useState(false),
    [step, setStep] = useState(0),
    [error, setError] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (!pending) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(
      () => setStep((s) => (s + 1) % readPaths.length),
      700,
    );
    return () => window.clearInterval(id);
  }, [pending]);
  async function create(site: string, permission: boolean) {
    setPending(true);
    setStep(0);
    setError("");
    try {
      const response = await fetch("/api/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: site, allowed: permission }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.push(`/dashboard/${result.slug}`);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "We could not read that website.",
      );
      setPending(false);
    }
  }
  return (
    <div className={`create-clerk ${compact ? "compact" : ""}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void create(url, allowed);
        }}
      >
        <label
          htmlFor={compact ? "shop-url-bottom" : "shop-url"}
          className="sr-only"
        >
          Your shop website
        </label>
        <div className="url-row">
          <span className="url-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle
                cx="12"
                cy="12"
                r="8"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path
                d="M4 12h16M12 4c5 5 5 11 0 16-5-5-5-11 0-16Z"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
          </span>
          <input
            id={compact ? "shop-url-bottom" : "shop-url"}
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder="https://your-shop.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            maxLength={2000}
            disabled={pending}
          />
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Reading your pages…" : "Create my clerk"}
            {!pending && <Arrow />}
          </button>
        </div>
        <label className="consent">
          <input
            type="checkbox"
            checked={allowed}
            onChange={(e) => setAllowed(e.target.checked)}
            required
            disabled={pending}
          />
          <span>This is my website, or I have permission to use it.</span>
        </label>
        {pending && (
          <p className="decoding" role="status">
            <span className="decoding-caret" aria-hidden="true" />
            Reading{" "}
            <span className="decoding-path" key={step}>
              {readPaths[step]}
            </span>
            <span className="sr-only">
              Opening your counter. This can take up to half a minute.
            </span>
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <button
        className="sample-link"
        type="button"
        onClick={() => void create("https://stillroom.example", true)}
        disabled={pending}
      >
        Just looking? Start with our sample shop <Arrow diagonal />
      </button>
    </div>
  );
}
