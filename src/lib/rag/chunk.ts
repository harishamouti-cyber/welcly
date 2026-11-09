import { randomUUID } from "node:crypto";
import type { SourcePage } from "@/lib/types";

export type TextChunk = {
  id: string;
  shop_id: string;
  page_id: string;
  url: string;
  title: string;
  content: string;
  token_estimate: number;
  embedding?: number[] | null;
};

/** Split page text into overlapping retrieval chunks; keep Product: lines whole. */
export function chunkPages(pages: SourcePage[]): TextChunk[] {
  const chunks: TextChunk[] = [];
  for (const page of pages) {
    const lines = page.text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    let buf = "";
    const flush = () => {
      const content = buf.trim();
      if (content.length < 40) {
        buf = "";
        return;
      }
      chunks.push({
        id: randomUUID(),
        shop_id: page.shop_id,
        page_id: page.id,
        url: page.url,
        title: page.title,
        content: content.slice(0, 1800),
        token_estimate: Math.ceil(content.length / 4),
      });
      buf = "";
    };
    for (const line of lines) {
      if (/^Product:/i.test(line)) {
        flush();
        buf = line;
        flush();
        continue;
      }
      if ((buf + "\n" + line).length > 1200) flush();
      buf = buf ? `${buf}\n${line}` : line;
    }
    flush();
  }
  return chunks;
}
