import { randomUUID } from "node:crypto";
import { seedCrawl, continueCrawl, fingerprint } from "../src/lib/crawl/runner.ts";
import { answerQuestion } from "../src/lib/answers.ts";
import { chunkPages } from "../src/lib/rag/chunk.ts";

const shops = [
  {
    kind: "Shopify beauty",
    url: "https://kyliecosmetics.com",
    questions: ["do you have lipstick?", "shipping to Canada", "where is my order 123?"],
  },
  {
    kind: "Shopify apparel",
    url: "https://www.allbirds.com",
    questions: ["what sneakers do you sell?", "returns", "order status"],
  },
  {
    kind: "Shopify flowers / small DTC",
    url: "https://www.urbanstems.com",
    questions: ["do you deliver roses?", "refund policy", "track my order"],
  },
  {
    kind: "Clinic-ish / Curology",
    url: "https://www.curology.com",
    questions: ["what is FormulaRx?", "contact", "where is my order?"],
  },
  {
    kind: "JS-heavy Sephora",
    url: "https://www.sephora.com",
    questions: ["lipstick", "shipping", "order status"],
  },
];

for (const shop of shops) {
  const t0 = Date.now();
  console.log("\n====", shop.kind, shop.url);
  try {
    const id = randomUUID();
    let seed = await seedCrawl(shop.url, id);
    let pages = [...seed.pages];
    let ticks = 0;
    while (!seed.finished && ticks < 3) {
      ticks++;
      const next = await continueCrawl({
        shopId: id,
        siteUrl: seed.url,
        queue: seed.queue,
        existingUrls: pages.map((p) => p.url),
        existingFingerprints: pages.map((p) => fingerprint(p.text)),
      });
      pages.push(...next.pages);
      seed = { ...seed, ...next, pages };
    }
    const chunks = chunkPages(pages);
    console.log(
      JSON.stringify({
        ok: true,
        ms: Date.now() - t0,
        name: seed.name,
        pages: pages.length,
        queueLeft: seed.queue.length,
        chunks: chunks.length,
        finished: seed.finished,
        titles: pages.slice(0, 12).map((p) => p.title.slice(0, 60)),
      }),
    );
    const fake = {
      id,
      slug: "audit",
      name: seed.name,
      site_url: seed.url,
      greeting: "Hi",
      unknown_reply: "I do not know from these pages.",
      brand_color: "#000",
      visits_enabled: false,
      notify_email: null,
      owner_id: null,
      claim_hash: null,
      created_at: new Date().toISOString(),
      message_count: 0,
      message_period: "2026-11",
    };
    for (const q of shop.questions) {
      const a = await answerQuestion(fake, pages, q);
      console.log(
        JSON.stringify({
          q,
          unknown: a.unknown,
          content: a.content.slice(0, 220),
          sources: a.sources.map((s) => s.title).slice(0, 2),
        }),
      );
    }
  } catch (e) {
    console.log(
      JSON.stringify({
        ok: false,
        ms: Date.now() - t0,
        error: e instanceof Error ? e.message : String(e),
      }),
    );
  }
}
