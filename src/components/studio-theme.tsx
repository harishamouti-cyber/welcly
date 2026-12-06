"use client";
import { useEffect, useState } from "react";
import { Moon, Sun } from "@phosphor-icons/react";

type Theme = "light" | "dark";
const KEY = "welcly-studio-theme";

/** Light / dark switch for the Studio. With no saved choice it starts light. */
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
    const id = window.setTimeout(() => setTheme(saved ?? "light"), 0);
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
      aria-label="Dark mode"
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        setTheme(next);
        try {
          localStorage.setItem(KEY, next);
        } catch {
          /* ignore */
        }
      }}
    >
      {theme === "dark" ? (
        <Sun size={18} aria-hidden="true" />
      ) : (
        <Moon size={18} aria-hidden="true" />
      )}
    </button>
  );
}
