"use client";
import { useEffect, useState } from "react";
import { CopyBox } from "./copy-box";

type State = {
  callbackUrl: string;
  verifyToken: string;
  appSecretSaved: boolean;
  whatsapp: string | null;
  instagram: string | null;
};

/**
 * WhatsApp and Instagram: the same answers, in the apps customers already use. The shop connects
 * its own Meta app (Meta requires that for business messaging). Tokens are write-only.
 */
export function ChannelsPanel({ slug }: { slug: string }) {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function load() {
    const res = await fetch(`/api/shops/${slug}/channels`, { cache: "no-store" });
    if (res.ok) setState(await res.json());
  }
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function send(method: "PUT" | "DELETE", payload: object, done: string) {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch(`/api/shops/${slug}/channels`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Could not save.");
      setStatus(result.label ? `${done}: ${result.label}.` : done);
      await load();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;
  const form = (channel: "whatsapp" | "instagram") => (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const d = new FormData(f);
        const ok = await send(
          "PUT",
          {
            channel,
            account_id: String(d.get("account_id") || ""),
            token: String(d.get("token") || ""),
            ...(d.get("app_secret") ? { app_secret: String(d.get("app_secret")) } : {}),
          },
          "Connected",
        );
        if (ok) f.reset();
      }}
    >
      <div className="field">
        <label htmlFor={`${channel}-id`}>{channel === "whatsapp" ? "Phone number ID" : "Instagram account ID"}</label>
        <input id={`${channel}-id`} name="account_id" inputMode="numeric" required autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor={`${channel}-token`}>{channel === "whatsapp" ? "Permanent access token" : "Instagram access token"}</label>
        <input id={`${channel}-token`} name="token" type="password" required autoComplete="off" />
      </div>
      {!state.appSecretSaved ? (
        <div className="field">
          <label htmlFor={`${channel}-secret`}>Meta app secret</label>
          <input id={`${channel}-secret`} name="app_secret" type="password" required autoComplete="off" />
        </div>
      ) : null}
      <button className="btn" disabled={busy}>
        {busy ? "Checking with Meta…" : `Connect ${channel === "whatsapp" ? "WhatsApp" : "Instagram"}`}
      </button>
    </form>
  );

  return (
    <section className="channels-panel" aria-labelledby="channels-title">
      <h2 id="channels-title">WhatsApp and Instagram</h2>
      <p className="small muted">
        Customers message your WhatsApp number or Instagram account and get the same answers as on your
        website, only from your pages. Questions it can’t answer, and your replies from Studio, work the
        same way too.
      </p>
      <ol className="small muted order-lookup-steps">
        <li>
          At developers.facebook.com, create an app of type Business and add the WhatsApp and/or Instagram
          product.
        </li>
        <li>
          In the app, open Webhooks. Paste the Callback URL and Verify token below, then subscribe to{" "}
          <strong>messages</strong>.
        </li>
        <li>
          WhatsApp: from WhatsApp › API Setup, copy the Phone number ID and create a permanent token (a
          System User token with whatsapp_business_messaging). Instagram: from Instagram › API setup with
          Instagram login, copy the account ID and generate a token.
        </li>
        <li>Copy the App secret from App settings › Basic. Welcly stores every token encrypted.</li>
      </ol>
      <CopyBox text={state.callbackUrl} label="Copy callback URL" />
      <CopyBox text={state.verifyToken} label="Copy verify token" />
      <div className="channels-grid">
        <div>
          <h3>WhatsApp</h3>
          {state.whatsapp ? (
            <p>
              <strong>Connected</strong> {state.whatsapp}.{" "}
              <button type="button" className="text-button" disabled={busy} onClick={() => void send("DELETE", { channel: "whatsapp" }, "Disconnected")}>
                Disconnect
              </button>
            </p>
          ) : (
            form("whatsapp")
          )}
        </div>
        <div>
          <h3>Instagram</h3>
          {state.instagram ? (
            <p>
              <strong>Connected</strong> {state.instagram}.{" "}
              <button type="button" className="text-button" disabled={busy} onClick={() => void send("DELETE", { channel: "instagram" }, "Disconnected")}>
                Disconnect
              </button>
            </p>
          ) : (
            form("instagram")
          )}
        </div>
      </div>
      <p className="small muted">
        WhatsApp lets you reply freely within 24 hours of a customer’s last message. Messages from WhatsApp and
        Instagram count toward your monthly messages like website chats.
      </p>
      {status ? <p className="success" role="status">{status}</p> : null}
      {error ? <p className="error" role="alert">{error}</p> : null}
    </section>
  );
}
