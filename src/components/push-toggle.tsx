"use client";
import { useEffect, useState } from "react";

function keyBytes(base64url: string) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/**
 * "Notify me on this phone": the owner's phone buzzes when a visitor asks for a person or writes
 * while the owner is chatting. Shown only where the browser and the server both support it.
 */
export function PushToggle({ slug }: { slug: string }) {
  const [state, setState] = useState<"loading" | "unsupported" | "off" | "on" | "blocked" | "unconfigured">("loading");
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (alive) setState("unsupported");
        return;
      }
      try {
        const res = await fetch(`/api/shops/${slug}/push`, { cache: "no-store" });
        const data = (await res.json()) as { configured?: boolean; publicKey?: string | null };
        if (!data.configured || !data.publicKey) {
          if (alive) setState("unconfigured");
          return;
        }
        if (alive) setKey(data.publicKey);
        if (Notification.permission === "denied") {
          if (alive) setState("blocked");
          return;
        }
        const reg = await navigator.serviceWorker.getRegistration("/dashboard/");
        const sub = await reg?.pushManager.getSubscription();
        if (alive) setState(sub ? "on" : "off");
      } catch {
        if (alive) setState("unsupported");
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  async function turnOn() {
    setError("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/welcly-push-sw.js", { scope: "/dashboard/" });
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key!) }));
      const res = await fetch(`/api/shops/${slug}/push`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Could not turn on notifications.");
      setState("on");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not turn on notifications.");
    }
  }

  async function turnOff() {
    setError("");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/dashboard/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch(`/api/shops/${slug}/push`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setError("Could not turn off notifications.");
    }
  }

  if (state === "loading" || state === "unconfigured") return null;
  return (
    <div className="push-toggle">
      {state === "unsupported" ? (
        <p className="small muted">
          This browser can’t show notifications. On iPhone, add Welcly Studio to your home screen first
          (Share › Add to Home Screen), then open it from there.
        </p>
      ) : state === "blocked" ? (
        <p className="small muted">Notifications are blocked for this site in your browser settings.</p>
      ) : state === "on" ? (
        <p className="small">
          <strong>This phone gets a notification</strong> when a visitor asks for a person.{" "}
          <button type="button" className="text-button" onClick={() => void turnOff()}>
            Turn off
          </button>
        </p>
      ) : (
        <button type="button" className="btn secondary" onClick={() => void turnOn()}>
          Notify me on this phone
        </button>
      )}
      {error ? (
        <p className="error small" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
