import type { SourcePage } from "@/lib/types";
import { chunkPages } from "@/lib/rag/chunk";
import { embedTexts } from "@/lib/rag/embed";
import { appendChunks, replaceChunks } from "@/lib/store";

export async function indexPages(
  shopId: string,
  pages: SourcePage[],
  mode: "replace" | "append" = "append",
) {
  const chunks = chunkPages(pages);
  if (!chunks.length) return 0;
  const embeddings = await embedTexts(chunks.map((c) => c.content));
  chunks.forEach((chunk, i) => {
    chunk.embedding = embeddings[i];
  });
  if (mode === "replace") await replaceChunks(shopId, chunks);
  else await appendChunks(shopId, chunks);
  return chunks.length;
}
