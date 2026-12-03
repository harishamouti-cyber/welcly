import assert from "node:assert/strict";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT = "100000";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY"])
  delete process.env[key];

const CHUNKS = [{ page_id: "p1", content: "We ship to Canada. Delivery to Canada costs £12 and takes 7 to 10 working days." }];

function feed(raw: string, size = 5) {
  return import("../src/lib/answer-stream").then(({ createAnswerStreamer }) => {
    let shown = "";
    const s = createAnswerStreamer({ chunks: CHUNKS, onDelta: (d) => (shown += d) });
    for (let i = 0; i < raw.length; i += size) s.push(raw.slice(i, i + size));
    return { shown, streamed: s.streamed };
  });
}

test("streams the answer only after a real quote, and holds a half-written word", async () => {
  const raw = JSON.stringify({
    unknown: false,
    citations: [{ page_id: "p1", quote: "Delivery to Canada costs £12" }],
    answer: "Yes, delivery to Canada is £12 and takes 7 to 10 working days.",
  });
  const { shown, streamed } = await feed(raw);
  assert.equal(streamed, true);
  assert.equal(shown, "Yes, delivery to Canada is £12 and takes 7 to 10 working days.");
});

test("nothing streams when the quote is not on the page", async () => {
  const raw = JSON.stringify({
    unknown: false,
    citations: [{ page_id: "p1", quote: "Free delivery to Canada on every order" }],
    answer: "Delivery to Canada is free.",
  });
  assert.equal((await feed(raw)).shown, "");
});

test("nothing streams for unknown, or when the answer comes before its citations", async () => {
  assert.equal((await feed(JSON.stringify({ unknown: true, citations: [], answer: "I don't know." }))).shown, "");
  const early = JSON.stringify({
    unknown: false,
    answer: "Delivery to Canada is £12.",
    citations: [{ page_id: "p1", quote: "Delivery to Canada costs £12" }],
  });
  assert.equal((await feed(early)).shown, "");
});

test("streaming stops before a number that is not on the page", async () => {
  const raw = JSON.stringify({
    unknown: false,
    citations: [{ page_id: "p1", quote: "Delivery to Canada costs £12" }],
    answer: "Delivery to Canada costs £12 and arrives in 3 days.",
  });
  const { shown } = await feed(raw, 3);
  assert.ok("Delivery to Canada costs £12 and arrives in 3 days.".startsWith(shown));
  assert.doesNotMatch(shown, /\b3\b/);
});

test("escaped characters are decoded as they stream", async () => {
  const raw = JSON.stringify({
    unknown: false,
    citations: [{ page_id: "p1", quote: "We ship to Canada." }],
    answer: "Yes, we ship to \"Canada\".\nIt’s easy.",
  });
  assert.equal((await feed(raw, 2)).shown, "Yes, we ship to \"Canada\".\nIt’s easy.");
});

test("the same question typed differently finds the same prepared answer", async () => {
  const { normalizeQuestion, sharedCacheGet, sharedCacheSet, cacheClear } = await import("../src/lib/answer-cache");
  assert.equal(normalizeQuestion("Do you ship to Canada?"), normalizeQuestion("  do you SHIP to canada "));
  assert.notEqual(normalizeQuestion("Do you ship to Canada?"), normalizeQuestion("Do you ship to Australia?"));
  cacheClear();
  await sharedCacheSet("k1", "v1", { shopId: "s1" });
  assert.equal(await sharedCacheGet("k1"), "v1");
  assert.equal(await sharedCacheGet("k2"), null);
});

test("a streamed model reply reaches the visitor word by word and the final answer matches", async () => {
  process.env.OPENROUTER_API_KEY = "test";
  const { setProviderFetch } = await import("../src/lib/providers");
  const { answerQuestion } = await import("../src/lib/answers");
  const { cacheClear } = await import("../src/lib/answer-cache");
  const { demoShop, demoPages } = await import("../src/lib/demo");
  cacheClear();
  let calls = 0;
  setProviderFetch((async (_url: string, init: RequestInit) => {
    calls += 1;
    const body = JSON.parse(String(init.body));
    assert.equal(body.stream, true);
    const user = JSON.parse(body.messages.at(-1).content) as { chunks: { page_id: string; text: string }[] };
    const chunk = user.chunks.find((c) => /Canada/.test(c.text)) || user.chunks[0];
    const quote = chunk.text.match(/[^.]*Canada[^.]*\./)?.[0]?.trim() || chunk.text.slice(0, 40);
    const json = JSON.stringify({ unknown: false, citations: [{ page_id: chunk.page_id, quote }], answer: "Yes, we ship to the United Kingdom and to Canada." });
    const frames = json.match(/[\s\S]{1,6}/g)!.map((piece) => `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
    const enc = new TextEncoder();
    return new Response(new ReadableStream({ start(c) { for (const f of frames) c.enqueue(enc.encode(f)); c.enqueue(enc.encode("data: [DONE]\n\n")); c.close(); } }), { headers: { "content-type": "text/event-stream" } });
  }) as typeof fetch);
  try {
    let shown = "";
    const pieces: string[] = [];
    const a = await answerQuestion(demoShop, demoPages, "Do you ship to Canada?", { onDelta: (d) => { shown += d; pieces.push(d); } });
    assert.ok(pieces.length > 2, "arrives in several pieces");
    assert.equal(shown, a.content);
    // Asked again, typed differently: answered from memory, no second model call.
    const again = await answerQuestion(demoShop, demoPages, "do you ship to canada");
    assert.equal(again.content, a.content);
    assert.equal(calls, 1);
  } finally {
    setProviderFetch(null);
    delete process.env.OPENROUTER_API_KEY;
    cacheClear();
  }
});

test("warm-up picks starter questions first, without repeats, and a bounded list", async () => {
  const { questionsToWarm } = await import("../src/lib/answer-warm");
  const list = questionsToWarm({ starter_questions: ["Are dogs welcome?", "Do you ship to Canada?"] }, ["do you ship to canada?"]);
  assert.equal(list[0], "Are dogs welcome?");
  assert.equal(list.filter((q) => q.toLowerCase() === "do you ship to canada?").length, 1);
  assert.ok(list.length <= 12);
});
