import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * Speed budget. The model is faked so these numbers measure only Welcly's own work: finding the
 * passages, building the prompt, checking the answer, the answer memory and streaming. If a change
 * makes any of them slower than the budget, the build fails before it can be released.
 * Budgets are generous for slow CI machines; locally each step takes a small fraction of them.
 */
process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY"])
  delete process.env[key];

const BUDGET = {
  /** Our own work around one model call (retrieval, prompt, checks, cards). */
  pipelineMs: 400,
  /** A question answered before, typed differently. */
  rememberedMs: 40,
  /** Verified words must reach the visitor while the model is still writing, not after. */
  streamingHeadStartMs: 100,
  /** Questions per second the matching step must handle on the sample shop. */
  retrievalPerSecond: 50,
};

const QUESTIONS = ["Do you ship to Canada?", "Can I return something?", "Are dogs welcome?", "What are your opening hours?"];

/** A fake streaming model that quotes the first passage it is given, one small piece at a time. */
function fakeModel(frameDelayMs: number) {
  return (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const user = JSON.parse(body.messages.at(-1).content) as { chunks: { page_id: string; text: string }[] };
    const chunk = user.chunks[0];
    const quote = (chunk.text.match(/[^.]{12,}\./)?.[0] || chunk.text.slice(0, 40)).trim();
    const words = quote.replace(/\d+/g, "").split(/\s+/).slice(0, 12).join(" ");
    const answer = `From our page: ${words}. Happy to help with anything else about the shop, just ask me here.`;
    const json = JSON.stringify({ unknown: false, citations: [{ page_id: chunk.page_id, quote }], answer });
    const pieces = json.match(/[\s\S]{1,8}/g)!;
    const enc = new TextEncoder();
    if (!body.stream) {
      return new Response(JSON.stringify({ choices: [{ message: { content: json } }] }), { headers: { "content-type": "application/json" } });
    }
    return new Response(
      new ReadableStream({
        async start(c) {
          for (const p of pieces) {
            c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`));
            if (frameDelayMs) await new Promise((r) => setTimeout(r, frameDelayMs));
          }
          c.enqueue(enc.encode("data: [DONE]\n\n"));
          c.close();
        },
      }),
      { headers: { "content-type": "text/event-stream" } },
    );
  }) as typeof fetch;
}

async function setup(frameDelayMs = 0) {
  process.env.OPENROUTER_API_KEY = "test";
  process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT = "100000";
  const { setProviderFetch } = await import("../src/lib/providers");
  const { cacheClear } = await import("../src/lib/answer-cache");
  const answers = await import("../src/lib/answers");
  const demo = await import("../src/lib/demo");
  setProviderFetch(fakeModel(frameDelayMs));
  cacheClear();
  return {
    ...answers,
    ...demo,
    done() {
      setProviderFetch(null);
      cacheClear();
      delete process.env.OPENROUTER_API_KEY;
    },
  };
}

test(`answer pipeline stays under ${BUDGET.pipelineMs} ms per question (model excluded)`, async () => {
  const s = await setup();
  try {
    await s.answerQuestion(s.demoShop, s.demoPages, "warm up the code paths");
    for (const q of QUESTIONS) {
      const t = performance.now();
      await s.answerQuestion(s.demoShop, s.demoPages, q, { lang: "en" });
      const ms = performance.now() - t;
      assert.ok(ms < BUDGET.pipelineMs, `"${q}" took ${ms.toFixed(0)} ms, budget ${BUDGET.pipelineMs} ms`);
    }
  } finally {
    s.done();
  }
});

test(`a remembered answer comes back in under ${BUDGET.rememberedMs} ms`, async () => {
  const s = await setup();
  try {
    for (const q of QUESTIONS) {
      await s.answerQuestion(s.demoShop, s.demoPages, q, { lang: "en" });
      const t = performance.now();
      await s.answerQuestion(s.demoShop, s.demoPages, `  ${q.toLowerCase().replace("?", "")} `, { lang: "en" });
      const ms = performance.now() - t;
      assert.ok(ms < BUDGET.rememberedMs, `remembered "${q}" took ${ms.toFixed(1)} ms, budget ${BUDGET.rememberedMs} ms`);
    }
  } finally {
    s.done();
  }
});

test(`first words reach the visitor at least ${BUDGET.streamingHeadStartMs} ms before the model finishes`, async () => {
  const s = await setup(15);
  try {
    const t = performance.now();
    let first = 0;
    await s.answerQuestion(s.demoShop, s.demoPages, "Do you ship to Canada?", {
      lang: "en",
      onDelta: () => {
        if (!first) first = performance.now() - t;
      },
    });
    const total = performance.now() - t;
    assert.ok(first > 0, "no words were streamed");
    assert.ok(
      total - first >= BUDGET.streamingHeadStartMs,
      `first words at ${first.toFixed(0)} ms, model done at ${total.toFixed(0)} ms: words must appear while it is still writing`,
    );
  } finally {
    s.done();
  }
});

test(`matching handles at least ${BUDGET.retrievalPerSecond} questions per second`, async () => {
  const s = await setup();
  process.env.WELCLY_MODEL_OFF = "true";
  try {
    const n = 40;
    const t = performance.now();
    for (let i = 0; i < n; i++) await s.answerQuestion(s.demoShop, s.demoPages, `${QUESTIONS[i % QUESTIONS.length]} ${i}`, { searchOnly: true });
    const perSecond = n / ((performance.now() - t) / 1000);
    assert.ok(perSecond >= BUDGET.retrievalPerSecond, `${perSecond.toFixed(0)} questions per second`);
  } finally {
    delete process.env.WELCLY_MODEL_OFF;
    s.done();
  }
});
