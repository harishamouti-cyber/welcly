import { crawlSite } from "../src/lib/crawler.ts";
import { randomUUID } from "node:crypto";

for (const url of [
  "https://www.theordinary.com",
  "https://kyliecosmetics.com",
  "https://www.curology.com",
  "https://www.urbanstems.com",
  "https://www.sephora.com",
]) {
  const t = Date.now();
  try {
    const r = await crawlSite(url, randomUUID());
    console.log(
      JSON.stringify({
        url,
        ok: true,
        ms: Date.now() - t,
        pages: r.pages.length,
        skipped: r.skipped,
        titles: r.pages.map((p) => p.title.slice(0, 70)),
      }),
    );
  } catch (e) {
    console.log(
      JSON.stringify({
        url,
        ok: false,
        ms: Date.now() - t,
        error: e instanceof Error ? e.message : String(e),
      }),
    );
  }
}
