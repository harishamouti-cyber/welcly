/**
 * The shop's public questions page (/a/<slug>/questions), only when the owner switches it on:
 * the owner's own answers to shoppers' questions and the product questions they approved, so
 * visitors who never open the chat, search engines and AI assistants can read them too.
 */
import { faqStatus, type FaqItem } from "./faq";
import type { ProductQa } from "./product-qa";
import type { SourcePage } from "./types";

export type PublicQa = { general: FaqItem[]; products: Array<{ title: string; items: FaqItem[] }> };

export function publicQa(ownerPages: SourcePage[], productQa: ProductQa[]): PublicQa {
  const { toAdd, onSite } = faqStatus(ownerPages);
  const general = [...toAdd, ...onSite].slice(0, 60);
  const byProduct = new Map<string, FaqItem[]>();
  for (const q of productQa) {
    if (q.status !== "approved" || !q.answer.trim()) continue;
    const list = byProduct.get(q.product_title) || [];
    if (list.length < 10) list.push({ question: q.question, answer: q.answer });
    byProduct.set(q.product_title, list);
  }
  const products = [...byProduct.entries()].map(([title, items]) => ({ title, items })).slice(0, 40);
  return { general, products };
}

/** Schema.org FAQPage data for every question on the page, or null when there are none. */
export function publicQaJsonLd(qa: PublicQa) {
  const all = [...qa.general, ...qa.products.flatMap((p) => p.items)].slice(0, 100);
  if (!all.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: all.map((i) => ({ "@type": "Question", name: i.question, acceptedAnswer: { "@type": "Answer", text: i.answer } })),
  };
}
