"use client";
import { track } from "./analytics";
import { useEffect, useMemo, useState } from "react";

const DEV_ONLY = process.env.NODE_ENV === "development";
import { DEMO_SITE_URL } from "@/lib/demo";
import { useRouter } from "next/navigation";
import { Arrow } from "./brand";
import { OpeningCounter } from "./opening-counter";
import {
  EMPTY_PROGRESS,
  NDJSON,
  applyEvent,
  readLines,
  type LiveProgress,
} from "@/lib/create-progress";

/** Reads the create response: a live NDJSON stream, or plain JSON from an older server. */
async function readCreate(
  response: Response,
  onProgress: (update: (state: LiveProgress) => LiveProgress) => void,
): Promise<Record<string, unknown>> {
  const type = response.headers.get("content-type") || "";
  if (!type.includes(NDJSON) || !response.body) {
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Create failed.");
    return result;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const { events, rest } = readLines(done ? `${buffer}\n` : buffer);
    buffer = rest;
    for (const event of events) {
      if (event.kind === "error") throw new Error(event.error);
      if (event.kind === "done") return event.result;
      const at = Date.now();
      onProgress((state) => applyEvent(state, event, at));
    }
    if (done) break;
  }
  throw new Error(
    "The connection dropped before setup finished. Please try again.",
  );
}

function hostFrom(value: string) {
  try {
    const withProtocol = /^https?:\/\//i.test(value)
      ? value
      : `https://${value}`;
    return new URL(withProtocol).hostname.replace(/^www\./, "");
  } catch {
    return value.replace(/^https?:\/\//i, "").split("/")[0] || "your shop";
  }
}

function nicheFrom(host: string) {
  const h = host.toLowerCase();
  if (/salon|hair|beauty|spa/.test(h)) return "salon";
  if (/clinic|dental|health|physio|care/.test(h)) return "clinic";
  if (/cafe|coffee|bakery|kitchen|restaurant/.test(h)) return "cafe";
  if (/studio|atelier|workshop|maker|gallery/.test(h)) return "studio";
  if (/shop|store|boutique|wear|fashion|goods/.test(h)) return "boutique";
  return "shop";
}

export function CreateMae({ compact = false }: { compact?: boolean }) {
  const [url, setUrl] = useState(""),
    [allowed, setAllowed] = useState(false),
    [storePassword, setStorePassword] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [canRetry, setCanRetry] = useState(false),
    [titles, setTitles] = useState<string[]>([]),
    [pagesDone, setPagesDone] = useState(0),
    [pagesTotal, setPagesTotal] = useState(0),
    [live, setLive] = useState<LiveProgress>(EMPTY_PROGRESS);
  const router = useRouter();
  const host = useMemo(() => hostFrom(url || "your-shop.com"), [url]);
  const niche = useMemo(() => nicheFrom(host), [host]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefill = new URLSearchParams(window.location.search).get("url");
    if (prefill && prefill.trim()) {
      queueMicrotask(() => setUrl(prefill.trim()));
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("mae-creating", pending);
    return () => document.documentElement.classList.remove("mae-creating");
  }, [pending]);

  async function create(site: string, permission: boolean) {
    if (site !== url) setUrl(site); // the sample shop shows its real address while it loads
    setPending(true);
    setError("");
    setCanRetry(false);
    setTitles([]);
    setPagesDone(0);
    setPagesTotal(0);
    setLive(EMPTY_PROGRESS);
    try {
      const response = await fetch("/api/shops", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: `${NDJSON}, application/json`,
          "X-Welcly-Client": "create-mae",
        },
        body: JSON.stringify({
          url: site,
          allowed: permission,
          ...(DEV_ONLY && storePassword
            ? { storefrontPassword: storePassword }
            : {}),
        }),
      });
      const result = (await readCreate(response, setLive)) as {
        slug: string;
        titles?: unknown;
        notice?: unknown;
        crawl?: { done?: number; total?: number };
      };

      track("chatbot-created", { pages: result.crawl?.done || 0 });
      const pageTitles: string[] = Array.isArray(result.titles)
        ? result.titles
        : [];
      setTitles(pageTitles.length ? pageTitles : [hostFrom(site)]);
      setPagesDone(result.crawl?.done || pageTitles.length || 1);
      setPagesTotal(result.crawl?.total || 0);

      try {
        sessionStorage.setItem(
          "welcly-opening",
          JSON.stringify({
            slug: result.slug,
            titles: pageTitles,
            notice: typeof result.notice === "string" ? result.notice : null,
            at: Date.now(),
          }),
        );
      } catch {
        /* private mode */
      }

      // Hold the "Ready" moment so the owner sees what was read, warming Studio meanwhile.
      // Then columns rise carrying the address, Studio opens underneath, and they lift away.
      const target = `/dashboard/${result.slug}`;
      router.prefetch(target);
      const still = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      await new Promise((r) => setTimeout(r, still ? 1400 : 1500));
      if (!still) {
        const { closeCurtain, openCurtainOn } = await import("@/lib/curtain");
        await closeCurtain(hostFrom(site));
        openCurtainOn(target);
      }
      router.push(target);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "We could not read that website.";
      setError(message);
      setCanRetry(true);
      setPending(false);
    }
  }

  return (
    <div
      className={`create-mae niche-${niche} ${compact ? "compact" : ""} ${pending ? "is-pending" : ""}`}
      data-niche={niche}
    >
      {!pending ? (
        <>
          <p className="create-niche small muted" aria-live="polite">
            {url
              ? `Mae will greet this like a ${niche}.`
              : "Mae adapts to the kind of business."}
          </p>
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
              />
              <button className="btn" type="submit">
                Create chatbot
                <Arrow />
              </button>
            </div>
            {DEV_ONLY && (
              <label className="dev-password">
                <span>
                  Local testing only: storefront password for a Shopify test
                  store
                </span>
                <input
                  type="password"
                  value={storePassword}
                  onChange={(e) => setStorePassword(e.target.value)}
                  autoComplete="off"
                />
              </label>
            )}
            <label className="consent">
              <input
                type="checkbox"
                checked={allowed}
                onChange={(e) => setAllowed(e.target.checked)}
                required
              />
              <span>This is my website, or I have permission to use it.</span>
            </label>
            {error && (
              <div className="create-error" role="alert">
                <p>{error}</p>
                {canRetry ? (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => void create(url || DEMO_SITE_URL, true)}
                  >
                    Try again
                    <Arrow />
                  </button>
                ) : null}
              </div>
            )}
          </form>
          {!compact ? (
            <button
              className="sample-link"
              type="button"
              onClick={() => void create(DEMO_SITE_URL, true)}
            >
              Just looking? Start with our sample shop <Arrow diagonal />
            </button>
          ) : null}
        </>
      ) : (
        <OpeningCounter
          visible
          host={host}
          titles={titles}
          live={live}
          pagesDone={pagesDone}
          pagesTotal={pagesTotal}
        />
      )}
    </div>
  );
}
