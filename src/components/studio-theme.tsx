"use client";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const KEY = "welcly-studio-theme";

/** Light / dark switch for the Studio. With no saved choice it follows the system setting. */
export function StudioTheme() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    let saved: Theme | null = null;
    try {
      const v = localStorage.getItem(KEY);
      saved = v === "dark" || v === "light" ? v : null;
    } catch {
      /* private mode */
    }
    const system: Theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const id = window.setTimeout(() => setTheme(saved ?? system), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!theme) return;
    document.querySelector(".studio-app")?.setAttribute("data-theme", theme);
  }, [theme]);

  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="studio-theme"
      aria-pressed={theme === "dark"}
      onClick={() => {
        setTheme(next);
        try {
          localStorage.setItem(KEY, next);
        } catch {
          /* ignore */
        }
      }}
    >
      {theme === "dark" ? "Light mode" : "Dark mode"}
    </button>
  );
}
