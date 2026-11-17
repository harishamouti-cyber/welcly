"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { CustomCursor } from "./custom-cursor";

/** Cursor fallback plus an ink page wipe on in-app navigation. */
export function SiteChrome() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const curtain = document.getElementById("page-curtain");
    if (curtain && !reduce && Number(gsap.getProperty(curtain, "opacity")) > 0.4) {
      gsap.to(curtain, {
        yPercent: -100,
        duration: 0.7,
        ease: "power4.inOut",
        onComplete: () => {
          gsap.set(curtain, { autoAlpha: 0, yPercent: 100 });
          document.getElementById("main")?.focus({ preventScroll: true });
        },
      });
    } else if (curtain) {
      gsap.set(curtain, { autoAlpha: 0, yPercent: 100 });
    }

    let leaving = false;
    const navigate = (event: MouseEvent) => {
      if (
        reduce ||
        !curtain ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(
        "a[href]",
      );
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      let url: URL;
      try {
        url = new URL(link.href);
      } catch {
        return;
      }
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (
        url.pathname.startsWith("/api") ||
        url.pathname.startsWith("/embed") ||
        url.pathname.startsWith("/_next")
      ) {
        return;
      }
      event.preventDefault();
      if (leaving) return;
      leaving = true;
      router.prefetch(url.pathname);
      gsap.fromTo(
        curtain,
        { yPercent: 100, autoAlpha: 1 },
        {
          yPercent: 0,
          duration: 0.65,
          ease: "power4.inOut",
          onComplete: () => router.push(url.pathname + url.search + url.hash),
        },
      );
    };

    document.addEventListener("click", navigate, true);
    return () => document.removeEventListener("click", navigate, true);
  }, [pathname, router]);

  return <CustomCursor />;
}
