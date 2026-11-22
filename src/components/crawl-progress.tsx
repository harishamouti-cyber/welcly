"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type CrawlState = {
  status: string;
  done: number;
  total: number;
  titles: string[];
  kinds?: { products: number; policies: number; pages: number };
};

export function CrawlProgress({
  slug,
  initial,
}: {
  slug: string;
  initial: CrawlState;
}) {
  const [state, setState] = useState(initial);
  const router = useRouter();
  const running = state.status === "running" || state.status === "pending";

  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/shops/${slug}/crawl`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as CrawlState;
        if (cancelled) return;
        setState(data);
        if (data.status === "ready" || data.status === "failed") {
          router.refresh();
        }
      } catch {
        /* keep last known */
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [slug, running, router]);

  const total = state.total || Math.max(state.done, 1);
  const pct = Math.min(100, Math.round((state.done / total) * 100));

  return (
    <div className="crawl-progress">
      <div className="crawl-progress-head">
        <p className="small">
          {running ? "Still reading your site…" : "Mae is ready"}
        </p>
        <p className="crawl-progress-count">
          {state.done}
          {state.total ? ` / ${state.total}` : ""} pages
        </p>
      </div>
      <div
        className="crawl-progress-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Pages read"
      >
        <span style={{ width: `${Math.max(pct, running ? 4 : 0)}%` }} />
      </div>
      {state.titles?.length ? (
        <ul className="crawl-progress-titles">
          {state.titles.slice(0, 5).map((title, i) => (
            <li key={`${i}-${title}`}>{title}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
