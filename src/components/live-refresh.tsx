"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps an open conversation in Studio live: every few seconds, while the tab is visible, it asks
 * for messages newer than the last one shown and redraws the page when there are some.
 */
export function LiveRefresh({ slug, conversationId, after }: { slug: string; conversationId: string; after: string }) {
  const router = useRouter();
  const last = useRef(after);
  useEffect(() => {
    last.current = after;
  }, [after]);
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const res = await fetch(
          `/api/shops/${slug}/conversations/${conversationId}/messages?after=${encodeURIComponent(last.current)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { messages?: { created_at: string }[] };
        const newest = data.messages?.at(-1)?.created_at;
        if (newest && newest > last.current) {
          last.current = newest;
          router.refresh();
        }
      } catch {
        /* the next tick tries again */
      }
    };
    const id = window.setInterval(() => void tick(), 4000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [slug, conversationId, router]);
  return null;
}
