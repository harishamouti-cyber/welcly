/** OpenRouter embeddings (openai/text-embedding-3-small → 1536 dims). */
async function embedAzure(texts: string[]): Promise<(number[] | null)[] | null> {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const key = process.env.AZURE_OPENAI_API_KEY;
  const deployment = process.env.AZURE_OPENAI_EMBED_DEPLOYMENT;
  if (!endpoint || !key || !deployment || !texts.length) return null;
  const version = process.env.AZURE_OPENAI_API_VERSION || "2024-10-21";
  const out: (number[] | null)[] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 7000));
    try {
      const response = await fetch(
        `${endpoint.replace(/\/$/, "")}/openai/deployments/${deployment}/embeddings?api-version=${version}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(30000),
          headers: { "api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({ input: batch }),
        },
      );
      if (!response.ok) return null;
      const json = (await response.json()) as {
        data?: { embedding?: number[]; index?: number }[];
      };
      const byIndex = new Map(
        (json.data || []).map((row) => [row.index ?? 0, row.embedding || null]),
      );
      batch.forEach((_, idx) => out.push(byIndex.get(idx) || null));
    } catch {
      return null;
    }
  }
  return out;
}

export async function embedTexts(texts: string[]): Promise<(number[] | null)[]> {
  const azure = await embedAzure(texts);
  if (azure) return azure;
  const key = process.env.OPENROUTER_API_KEY;
  if (!key || !texts.length) return texts.map(() => null);
  const model =
    process.env.OPENROUTER_EMBED_MODEL || "openai/text-embedding-3-small";
  const out: (number[] | null)[] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 7000));
    try {
      const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "X-Title": "Welcly",
        },
        body: JSON.stringify({ model, input: batch }),
      });
      if (!response.ok) {
        out.push(...batch.map(() => null));
        continue;
      }
      const json = (await response.json()) as {
        data?: { embedding?: number[]; index?: number }[];
      };
      const byIndex = new Map(
        (json.data || []).map((row) => [row.index ?? 0, row.embedding || null]),
      );
      batch.forEach((_, idx) => out.push(byIndex.get(idx) || null));
    } catch {
      out.push(...batch.map(() => null));
    }
  }
  return out;
}

export function cosine(a: number[], b: number[]) {
  let dot = 0,
    na = 0,
    nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
