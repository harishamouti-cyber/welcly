"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { CopyBox } from "./copy-box";
import { Arrow } from "./brand";

const PLATFORMS = [
  {
    id: "shopify",
    label: "Shopify",
    steps: [
      "In Shopify admin, open Online Store → Themes → Edit code.",
      "Open theme.liquid (or the layout that wraps every page).",
      "Paste the embed snippet just before </body>, then save.",
    ],
  },
  {
    id: "wix",
    label: "Wix",
    steps: [
      "Open Settings → Custom Code (or Tracking & Analytics).",
      "Add a new code snippet that loads on all pages.",
      "Paste the embed snippet and place it in the body end.",
    ],
  },
  {
    id: "squarespace",
    label: "Squarespace",
    steps: [
      "Go to Settings → Advanced → Code Injection.",
      "Paste the embed snippet into the Footer box.",
      "Save, then visit your live site to confirm the bubble.",
    ],
  },
  {
    id: "wordpress",
    label: "WordPress",
    steps: [
      "Use a header/footer plugin, or your theme’s footer template.",
      "Paste the embed snippet before </body> on every page.",
      "Clear cache if you use a caching plugin, then reload.",
    ],
  },
  {
    id: "html",
    label: "Plain HTML",
    steps: [
      "Open the HTML template that wraps your storefront.",
      "Paste the embed snippet just before </body>.",
      "Deploy or refresh — the chatbot bubble appears bottom-right.",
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
}: Props) {
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]["id"]>(
    "shopify",
  );
  const [color, setColor] = useState(brandColor || "#2438A8");
  const [hello, setHello] = useState(greeting);
  const [position, setPosition] = useState<"right" | "left">("right");

  const active = useMemo(
    () => PLATFORMS.find((p) => p.id === platform) || PLATFORMS[0],
    [platform],
  );

  return (
    <div className="embed-layout">
      <div className="embed-steps">
        <header className="embed-intro">
          <p className="small muted">One line. Or one link.</p>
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
          <CopyBox text={snippet} label="Copy embed code" />
          <p className="small muted">
            Paste just before <code>&lt;/body&gt;</code>. The bubble appears in
            the corner you choose below.
          </p>
          <p className="small muted">
            Prefer an inline chat box? Use the iframe instead. Both only load
            on your site and the allowed domains in Settings.
          </p>
          <CopyBox text={iframeSnippet} label="Copy iframe code" />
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
        <div className="storefront-mock">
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
            <button type="button" className="welcly-fab" aria-hidden="true">
              {botName}
            </button>
            <div className="welcly-panel">
              <header style={{ background: color }}>{botName} · {host}</header>
              <p>{hello}</p>
              <div className="welcly-panel-input">Ask {botName}…</div>
            </div>
          </div>
        </div>
        <p className="small muted">
          Preview only — your live widget uses the saved Settings values.
        </p>
      </aside>
    </div>
  );
}
