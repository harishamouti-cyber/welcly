"use client";
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { CopyBox } from "./copy-box";
import { Arrow } from "./brand";
import { contrastInk } from "@/lib/contrast";

const PLATFORMS = [
  {
    id: "shopify",
    label: "Shopify",
    steps: [
      "In Shopify admin, open Online Store › Themes.",
      "Next to your current theme, open the ⋯ menu › Edit code, then open layout/theme.liquid.",
      "Paste the snippet on the line just above </body>, then Save.",
    ],
  },
  {
    id: "wordpress",
    label: "WordPress / Woo",
    steps: [
      "Download the plugin below. It is made for this chatbot.",
      "In WordPress, open Plugins › Add New › Upload Plugin, choose the zip, then Install Now.",
      "Click Activate. Clear your cache plugin if you use one, then reload your site.",
    ],
  },
  {
    id: "webflow",
    label: "Webflow",
    steps: [
      "Open Site settings › Custom code (needs a paid site plan).",
      "Paste the snippet into Footer code.",
      "Save changes, then Publish your site.",
    ],
  },
  {
    id: "wix",
    label: "Wix",
    steps: [
      "In your site dashboard, open Settings › Custom code (needs a Premium plan and a connected domain).",
      "Click + Add Custom Code and paste the snippet.",
      "Choose All pages, Load code once, place it in Body - end, then Apply.",
    ],
  },
  {
    id: "squarespace",
    label: "Squarespace",
    steps: [
      "Open Settings › Advanced › Code Injection (in newer accounts: Website › Pages › Custom code › Code Injection).",
      "Paste the snippet into the Footer box (needs a Core plan or higher).",
      "Save, then open your live site to see the bubble.",
    ],
  },
  {
    id: "html",
    label: "Plain HTML",
    steps: [
      "Open the HTML template that wraps your pages.",
      "Paste the snippet just before </body>.",
      "Deploy or refresh. The bubble appears in the chosen corner.",
    ],
  },
] as const;

type Props = {
  slug: string;
  host: string;
  snippet: string;
  iframeSnippet: string;
  botName: string;
  publicLink: string;
  greeting: string;
  brandColor: string;
  settingsHref: string;
  /** The shop's website builder, when Welcly recognised it: its steps open first. */
  initialPlatform?: string | null;
  /** "Is it live?" check, shown right under the code so the owner checks straight after pasting. */
  check?: ReactNode;
};

export function EmbedInstall({
  slug,
  host,
  snippet,
  iframeSnippet,
  botName,
  publicLink,
  greeting,
  brandColor,
  settingsHref,
  initialPlatform,
  check,
}: Props) {
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]["id"]>(
    () => PLATFORMS.find((p) => p.id === (initialPlatform === "woocommerce" ? "wordpress" : initialPlatform))?.id ||
      "html",
  );
  const [color, setColor] = useState(brandColor || "#2438A8");
  const [hello, setHello] = useState(greeting);
  const [position, setPosition] = useState<"right" | "left">("right");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const ink = contrastInk(color || "#2438A8");

  const active = useMemo(
    () => PLATFORMS.find((p) => p.id === platform) || PLATFORMS[0],
    [platform],
  );

  return (
    <div className="embed-layout">
      <div className="embed-steps">
        <header className="embed-intro">
          <h1>Put it on your site</h1>
          <p>
            The widget opens on <strong>{host}</strong>. Anywhere else, share
            the public link.
          </p>
        </header>

        <section className="embed-card">
          <span className="step-number">1</span>
          <h2>Add {botName} to your site</h2>
          <div className="platform-tabs" role="tablist" aria-label="Platform">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={platform === p.id}
                className={platform === p.id ? "is-active" : undefined}
                onClick={() => setPlatform(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <ol className="platform-steps">
            {active.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {platform === "wordpress" ? (
            <p>
              <a className="btn" href={`/api/shops/${slug}/wordpress-plugin`} download>
                Download the WordPress plugin
              </a>
            </p>
          ) : null}
          {platform === "wordpress" ? (
            <p className="small muted">Prefer pasting code? Use the snippet below in a header and footer plugin.</p>
          ) : null}
          <CopyBox text={snippet} label="Copy embed code" />
          <p className="small muted">
            Paste just before <code>&lt;/body&gt;</code>. The bubble appears in
            the corner you choose below.
          </p>
          {check}
          <p className="small muted">
            Prefer an inline chat box? Use the iframe instead. Both only load
            on your site and the allowed domains in Settings.
          </p>
          <CopyBox text={iframeSnippet} label="Copy iframe code" />
          <p className="small muted">
            Have a physical shop, café or salon?{" "}
            <a href={`/dashboard/${slug}/poster`}>Print a QR poster</a> for the counter, menus or receipts: customers
            scan it and ask on their phone.
          </p>
        </section>

        <section className="embed-card">
          <span className="step-number">2</span>
          <h2>Or share a link</h2>
          <p>
            Put this in an email, your social profile, or anywhere visitors need
            a hand.
          </p>
          <CopyBox
            text={publicLink}
            label="Copy public link"
            openHref={`/a/${slug}`}
            variant="inline"
          />
        </section>

        <section className="embed-card">
          <span className="step-number">3</span>
          <h2>Make it feel like your shop</h2>
          <p className="small muted">
            Preview here. Save colors and greeting in{" "}
            <Link href={settingsHref}>Settings</Link>.
          </p>
          <div className="widget-tune">
            <label>
              Color
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <label>
              Greeting
              <input
                type="text"
                value={hello}
                maxLength={160}
                onChange={(e) => setHello(e.target.value)}
              />
            </label>
            <fieldset>
              <legend>Position</legend>
              <label>
                <input
                  type="radio"
                  name="pos"
                  checked={position === "right"}
                  onChange={() => setPosition("right")}
                />
                Bottom right
              </label>
              <label>
                <input
                  type="radio"
                  name="pos"
                  checked={position === "left"}
                  onChange={() => setPosition("left")}
                />
                Bottom left
              </label>
            </fieldset>
          </div>
          <Link className="text-link" href={settingsHref}>
            Save in Settings
            <Arrow />
          </Link>
        </section>
      </div>

      <aside className="embed-preview" aria-label="Live widget preview">
        <div className="embed-viewport-toggle" role="tablist" aria-label="Preview viewport">
          <button
            type="button"
            role="tab"
            aria-selected={viewport === "desktop"}
            className={viewport === "desktop" ? "is-active" : undefined}
            onClick={() => setViewport("desktop")}
          >
            Desktop
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewport === "mobile"}
            className={viewport === "mobile" ? "is-active" : undefined}
            onClick={() => setViewport("mobile")}
          >
            Mobile sheet
          </button>
        </div>
        <div className={`storefront-mock${viewport === "mobile" ? " is-mobile" : ""}`}>
          <div className="storefront-chrome">
            <span />
            <span />
            <span />
            <em>{host}</em>
          </div>
          <div className="storefront-body">
            <p className="storefront-brand">{host}</p>
            <div className="storefront-hero" />
            <div className="storefront-grid">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div
            className={`welcly-bubble-preview is-${position}`}
            style={{ ["--bubble" as string]: color }}
          >
            <span className="welcly-fab" style={{ background: color, color: ink }} aria-hidden="true">
              Ask {botName}
            </span>
            <div className="welcly-panel">
              <header style={{ background: color, color: ink }}>
                {botName} on {host}
              </header>
              <p>{hello}</p>
              <div className="welcly-panel-input">Ask {botName}…</div>
            </div>
          </div>
        </div>
        <p className="small muted">
          Preview only. Your live widget uses the saved Settings values.
        </p>
      </aside>
    </div>
  );
}
