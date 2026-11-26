/**
 * One-off crawl audit against real public shops.
 * Run: node --import tsx scripts/audit-crawl.mjs
 */
import { crawlSite } from "../src/lib/crawler.ts";
import { answerQuestion } from "../src/lib/answers.ts";
import { randomUUID } from "node:crypto";

const shops = [
  {
    kind: "Shopify beauty",
    url: "https://kyliecosmetics.com",
    questions: ["do you have lipstick?", "do you ship to Canada?", "where is my order 123?"],
  },
  {
    kind: "Shopify DTC apparel",
    url: "https://www.allbirds.com",
    questions: ["what sneakers do you sell?", "shipping policy", "where is my order?"],
  },
  {
    kind: "Salon / spa style",
    url: "https://www.drybar.com",
    questions: ["what services do you offer?", "hours", "where is my order 99?"],
  },
  {
    kind: "Small Shopify local-ish / indie",
    url: "https://www.tentree.com",
    questions: ["what shirts do you sell?", "returns", "order status"],
  },
  {
    kind: "JS-heavy retailer",
    url: "https://www.sephora.com",
    questions: ["lipstick", "shipping", "order status"],
  },
];

function summarize(pages) {
  return pages.map((p) => ({
    title: p.title.slice(0, 80),
    url: p.url,
    chars: p.text.length,
    hasProduct: /Product:/.test(p.text),
    preview: p.text.replace(/\s+/g, " ").slice(0, 120),
  }));
}

for (const shop of shops) {
  const started = Date.now();
  console.log("\n==========");
  console.log(`${shop.kind}: ${shop.url}`);
  try {
    const result = await crawlSite(shop.url, randomUUID());
    const ms = Date.now() - started;
    console.log(
      JSON.stringify(
        {
          ok: true,
          ms,
          name: result.name,
          finalUrl: result.url,
          pages: result.pages.length,
          skipped: result.skipped,
          pageSummary: summarize(result.pages),
        },
        null,
        2,
      ),
    );
    const fakeShop = {
      id: "audit",
      slug: "audit",
      name: result.name,
      site_url: result.url,
      greeting: "Hi",
      unknown_reply: "I do not know from these pages.",
      accent: "#000",
      visits_enabled: false,
      owner_id: null,
      notify_email: null,
      embed_origins: [],
      created_at: new Date().toISOString(),
    };
    for (const q of shop.questions) {
      const answer = await answerQuestion(fakeShop, result.pages, q);
      console.log(
        JSON.stringify({
          q,
          unknown: answer.unknown,
          content: answer.content.slice(0, 220),
          sources: answer.sources.map((s) => s.title).slice(0, 3),
        }),
      );
    }
  } catch (error) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          ms: Date.now() - started,
          error: error instanceof Error ? error.message : String(error),
        },
        null,
        2,
      ),
    );
  }
}
