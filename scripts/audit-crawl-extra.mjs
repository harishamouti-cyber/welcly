import { crawlSite } from "../src/lib/crawler.ts";
import { randomUUID } from "node:crypto";

const urls = [
  { kind: "salon/beauty blocked earlier", url: "https://www.drybar.com" },
  { kind: "salon-adjacent DTC hair color", url: "https://www.madisonreed.com" },
  { kind: "clinic/service-ish local brand", url: "https://www.curology.com" },
  { kind: "small DTC flowers/gifts Shopify", url: "https://www.urbanstems.com" },
  { kind: "JS-ish eyewear", url: "https://www.warbyparker.com" },
  { kind: "beauty Ordinary", url: "https://www.theordinary.com" },
];

for (const shop of urls) {
  const t = Date.now();
  try {
    const r = await crawlSite(shop.url, randomUUID());
    console.log(
      JSON.stringify({
        kind: shop.kind,
        url: shop.url,
        ok: true,
        ms: Date.now() - t,
        pages: r.pages.length,
        skipped: r.skipped,
        name: r.name,
        titles: r.pages.map((p) => `${p.title} (${p.text.length})`),
      }),
    );
  } catch (e) {
    console.log(
      JSON.stringify({
        kind: shop.kind,
        url: shop.url,
        ok: false,
        ms: Date.now() - t,
        error: e instanceof Error ? e.message : String(e),
      }),
    );
  }
}
