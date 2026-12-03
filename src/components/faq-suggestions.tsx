"use client";
import { useState } from "react";
import { faqHtml, faqText, type FaqItem } from "@/lib/faq";

/**
 * "Put these on your website": the answers you wrote to missed questions, ready to paste into an
 * FAQ page, so the next visitor finds them on the site too (and search engines can show them).
 */
export function FaqSuggestions({ items, siteUrl }: { items: FaqItem[]; siteUrl: string }) {
  const [copied, setCopied] = useState<"" | "text" | "html">("");
  if (!items.length) return null;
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
      <p className="small muted">
        The HTML includes FAQ markup for search engines. Paste it into an HTML or Custom code block on
        your FAQ page.
      </p>
    </section>
  );
}
