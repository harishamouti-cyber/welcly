"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Website analytics with Umami (no cookies, so no cookie banner). Off unless
 * NEXT_PUBLIC_UMAMI_WEBSITE_ID is set. Only page paths are sent, never query strings, and
 * never pages that belong to shoppers or carry a token: a shop's chat page, the sample-shop
 * storefront, claim links and the sign-in check.
 */
const ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
const SRC = process.env.NEXT_PUBLIC_UMAMI_SRC || "https://cloud.umami.is/script.js";
const PRIVATE = /^\/(a|demo|demo-shop|claim|embed)(\/|$)|^\/login\/verify/;

type Umami = { track: (event?: string | ((p: Record<string, unknown>) => Record<string, unknown>), data?: Record<string, string | number | boolean>) => void };
const umami = () => (typeof window === "undefined" ? undefined : (window as unknown as { umami?: Umami }).umami);

/** A named moment worth counting ("chatbot-created", "claim-link-sent"). No-op without Umami. */
export function track(event: string, data?: Record<string, string | number | boolean>) {
  try {
    if (!PRIVATE.test(window.location.pathname)) umami()?.track(event, data);
  } catch {
    /* analytics must never break the page */
  }
}

function pageview(path: string) {
  if (PRIVATE.test(path)) return;
  umami()?.track((p) => ({ ...p, url: path, referrer: document.referrer ? new URL(document.referrer).origin : "" }));
}

export function Analytics() {
  const path = usePathname();
  useEffect(() => {
    if (ID && path) pageview(path);
  }, [path]);
  if (!ID) return null;
  return (
    <Script
      src={SRC}
      data-website-id={ID}
      data-auto-track="false"
      data-exclude-search="true"
      strategy="afterInteractive"
      onLoad={() => pageview(window.location.pathname)}
    />
  );
}
