"use client";
import { useState } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import { faqHtml, faqPasteGuide, faqText, type FaqItem } from "@/lib/faq";

/**
 * "Put these on your website": the answers you wrote to missed questions, ready to paste into an
 * FAQ page, so the next visitor finds them on the site too (and search engines can show them).
 */
export function FaqSuggestions({
  items,
  onSite = [],
  siteUrl,
  platform,
}: {
  items: FaqItem[];
  /** Answers the owner already put on the site, found at the latest re-read. */
  onSite?: FaqItem[];
  siteUrl: string;
  platform?: string | null;
}) {
  const [copied, setCopied] = useState<"" | "text" | "html">("");
  if (!items.length && !onSite.length) return null;
  const guide = faqPasteGuide(platform);
  async function copy(kind: "text" | "html") {
    try {
      await navigator.clipboard.writeText(kind === "html" ? faqHtml(items) : faqText(items));
      setCopied(kind);
      window.setTimeout(() => setCopied(""), 2500);
    } catch {
      setCopied("");
    }
  }
  let host = siteUrl;
  try {
    host = new URL(siteUrl).hostname;
  } catch {
    /* keep as is */
  }
  return (
    <section className="faq-suggestions" aria-labelledby="faq-title">
      <h2 id="faq-title">Put these on your website</h2>
      {items.length ? (
        <>
          <p className="small muted">
            Customers asked these and {host} doesn’t answer them yet. The chatbot already uses your answers;
            adding them to an FAQ page helps visitors who never open the chat, and lets Google show them.
          </p>
          <ol>
            {items.slice(0, 20).map((item) => (
              <li key={item.question}>
                <strong>{item.question}</strong>
                <p>{item.answer}</p>
              </li>
            ))}
          </ol>
          <div className="faq-actions">
            <button type="button" className="btn secondary" onClick={() => void copy("text")}>
              {copied === "text" ? "Copied" : "Copy as text"}
            </button>
            <button type="button" className="btn secondary" onClick={() => void copy("html")}>
              {copied === "html" ? "Copied" : "Copy for your website (HTML)"}
            </button>
          </div>
          <details className="faq-paste">
            <summary>How to add this on {guide.name}</summary>
            <ol>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {guide.tip ? <p className="small muted">{guide.tip}</p> : null}
          </details>
          <p className="small muted">
            The HTML includes FAQ markup for search engines. Once it’s on your site, it shows here as done after
            the next re-read.
          </p>
        </>
      ) : (
        <p className="small muted">Every answer you wrote is on {host} now.</p>
      )}
      {onSite.length ? (
        <div className="faq-done">
          <h3>Now on your site</h3>
          <ul>
            {onSite.slice(0, 20).map((item) => (
              <li key={item.question}>
                <CheckCircle size={16} weight="fill" aria-hidden="true" />
                <span>{item.question}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
