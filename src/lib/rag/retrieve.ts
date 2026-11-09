import type { TextChunk } from "./chunk";
import { cosine, embedTexts } from "./embed";
import { matchChunks } from "@/lib/store";

export type RetrievedChunk = {
  page_id: string;
  url: string;
  title: string;
  content: string;
  score: number;
};

function overlapScore(question: string, content: string) {
  const q =
    question
      .toLowerCase()
      .match(/[\p{L}\p{N}]{2,}/gu)
      ?.filter(
        (w) =>
          !/^(the|and|for|you|your|our|are|is|do|does|can|what|where|when|how|have|has|with|from|this|that|please|tell|about|any|some|of|to|on|in|at|or|an|my|me|we|it|be|by|not)$/i.test(
            w,
          ),
      ) || [];
  if (!q.length) return 0;
  const hay = new Set(
    content.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [],
  );
  const hits = q.filter((w) => hay.has(w)).length;
  if (hits < 2) return 0;
  return hits / q.length;
}

/** Merge keyword passages with vector chunk hits (OpenRouter embeddings + pgvector). */
export async function hybridRetrieve(opts: {
  shopId: string;
  question: string;
  keyword: RetrievedChunk[];
  localChunks?: TextChunk[];
}): Promise<RetrievedChunk[]> {
  const vectorHits: RetrievedChunk[] = [];
  const [queryEmbedding] = await embedTexts([opts.question]);

  if (queryEmbedding) {
    const remote = await matchChunks(opts.shopId, queryEmbedding, 8);
    for (const row of remote) {
      vectorHits.push({
        page_id: row.page_id,
        url: row.url,
        title: row.title,
        content: row.content,
        score: 0.5 + row.similarity * 0.5,
      });
    }
    if (!remote.length && opts.localChunks?.length) {
      for (const chunk of opts.localChunks) {
        if (!chunk.embedding) continue;
        const similarity = cosine(queryEmbedding, chunk.embedding);
        if (similarity < 0.16) continue;
        vectorHits.push({
          page_id: chunk.page_id,
          url: chunk.url,
          title: chunk.title,
          content: chunk.content,
          score: 0.5 + similarity * 0.5,
        });
      }
    }
  } else if (opts.localChunks?.length) {
    for (const chunk of opts.localChunks) {
      const score = overlapScore(opts.question, chunk.content);
      if (score < 0.25) continue;
      vectorHits.push({
        page_id: chunk.page_id,
        url: chunk.url,
        title: chunk.title,
        content: chunk.content,
        score,
      });
    }
  }

  const merged = [...opts.keyword, ...vectorHits].sort(
    (a, b) => b.score - a.score,
  );
  const out: RetrievedChunk[] = [];
  const seen = new Set<string>();
  for (const item of merged) {
    const key = `${item.page_id}:${item.content.slice(0, 96)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= 8) break;
  }
  return out;
}
