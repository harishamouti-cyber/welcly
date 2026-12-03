"use client";
import { createBrowserClient } from "@supabase/ssr";

/** The signed-in owner's Supabase client in the browser (two-step login setup and codes). */
export function browserAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}
