import type { TextChunk } from "./chunk";
import { cosine, embedTexts } from "./embed";
import { matchChunks } from "@/lib/store";

const STORED_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RetrievedChunk = {
  page_id: string;
  url: string;
  title: string;
  content: string;
  score: number;
};

/** Keyword overlap for a chunk. One distinctive word is enough; two short words are required. */
export function lexicalChunkScore(question: string, content: string) {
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
  if (hits === 1 && q.length === 1 && q[0].length >= 5) return 0.6;
  if (hits < 2) return 0;
  return hits / q.length;
}

/** Drop weak vector hits so they cannot outrank a real page match. */
export function vectorHitScore(similarity: number) {
  if (!Number.isFinite(similarity) || similarity < 0.28) return null;
  return Math.min(1, similarity);
}

/** Merge keyword passages with vector chunk hits (OpenRouter embeddings + pgvector). */
export async function hybridRetrieve(opts: {
  shopId: string;
  question: string;
  keyword: RetrievedChunk[];
  localChunks?: TextChunk[];
  /** Strong keyword hits already answer the question. Skip the embedding call. */
  skipVector?: boolean;
}): Promise<RetrievedChunk[]> {
  const vectorHits: RetrievedChunk[] = [];
  // A shop that only exists in memory (the store grader's temporary shop) has nothing stored
  // to search, and its id is not a database id: skip the embedding call and the query.
  const stored = STORED_ID.test(opts.shopId) || Boolean(opts.localChunks?.length);
  if (!opts.skipVector && stored) {
    const [queryEmbedding] = await embedTexts([opts.question]);

    if (queryEmbedding) {
      const remote = await matchChunks(opts.shopId, queryEmbedding, 8);
      for (const row of remote) {
        const score = vectorHitScore(row.similarity);
        if (score == null) continue;
        vectorHits.push({
          page_id: row.page_id,
          url: row.url,
          title: row.title,
          content: row.content,
          score,
        });
      }
      if (!remote.length && opts.localChunks?.length) {
        for (const chunk of opts.localChunks) {
          if (!chunk.embedding) continue;
          const score = vectorHitScore(cosine(queryEmbedding, chunk.embedding));
          if (score == null) continue;
          vectorHits.push({
            page_id: chunk.page_id,
            url: chunk.url,
            title: chunk.title,
            content: chunk.content,
            score,
          });
        }
      }
    } else if (opts.localChunks?.length) {
      for (const chunk of opts.localChunks) {
        const score = lexicalChunkScore(opts.question, chunk.content);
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
