import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { test, beforeEach } from "node:test";

// Each test fails providers on purpose: start without remembered cool-downs.
beforeEach(async () => (await import("../src/lib/providers")).resetProviderCooldown());

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of [
  "TOKENROUTER_API_KEY",
  "TOKENROUTER_BASE_URL",
  "TOKENROUTER_MODEL",
  "TOKENROUTER_LIGHT_MODEL",
  "LLM_API_KEY",
  "LLM_BASE_URL",
  "LLM_MODEL",
  "LLM_LIGHT_MODEL",
  "AZURE_OPENAI_API_KEY",
  "AZURE_OPENAI_ENDPOINT",
  "AZURE_OPENAI_DEPLOYMENT",
  "ORCAROUTER_API_KEY",
  "AGENTROUTER_API_KEY",
  "AGENTROUTER_BASE_URL",
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "OPENROUTER_API_KEY",
]) {
  delete process.env[key];
}

type Shop = import("../src/lib/types").Shop;
type SourcePage = import("../src/lib/types").SourcePage;

function shop(partial: Partial<Shop> & Pick<Shop, "id" | "slug" | "name">): Shop {
  return {
    site_url: "https://shop-a.example",
    greeting: "Hello",
    unknown_reply: "I don't know that from the site.",
    brand_color: "#3C5946",
    visits_enabled: true,
    notify_email: null,
    owner_id: null,
    claim_hash: null,
    created_at: new Date().toISOString(),
    message_count: 0,
    message_period: new Date().toISOString().slice(0, 7),
    plan: "draft",
    ...partial,
  };
}

test("inactive pro uses the draft allowance", async () => {
  const { messageCapForPlan } = await import("../src/lib/store");
  assert.equal(messageCapForPlan("pro"), 1000);
  assert.equal(messageCapForPlan("pro", "active"), 1000);
  assert.equal(messageCapForPlan("pro", "canceled"), 200);
  assert.equal(messageCapForPlan("draft"), 200);
});

test("shop A pages and leads are not returned for shop B", async () => {
  const { createChatbot, getLeads, getPages, saveLead } = await import("../src/lib/store");
  const a = shop({ id: randomUUID(), slug: `iso-a-${randomUUID().slice(0, 8)}`, name: "A" });
  const b = shop({
    id: randomUUID(),
    slug: `iso-b-${randomUUID().slice(0, 8)}`,
    name: "B",
    site_url: "https://shop-b.example",
  });
  const page: SourcePage = {
    id: randomUUID(),
    shop_id: a.id,
    url: "https://shop-a.example/ship",
    title: "Shipping",
    text: "We ship to Canada.",
    fetched_at: new Date().toISOString(),
  };
  await createChatbot(a, [page]);
  await createChatbot(b, []);
  const bPages = await getPages(b.id);
  assert.equal(bPages.some((item) => item.shop_id === a.id), false);
  await saveLead({
    id: randomUUID(),
    shop_id: a.id,
    email: "visitor@example.com",
    note: "Canada",
    kind: "email",
    created_at: new Date().toISOString(),
    notification_status: "unconfigured",
  });
  const bLeads = await getLeads(b.id);
  assert.equal(bLeads.some((lead) => lead.shop_id === a.id), false);
});

test("provider chain skips a 429 and logs the provider that answered", async () => {
  process.env.GROQ_API_KEY = "test-groq";
  process.env.OPENROUTER_API_KEY = "test-openrouter";
  const { completeChat, configuredProviders, setProviderFetch } = await import(
    "../src/lib/providers"
  );
  const seen: string[] = [];
  const logs: string[] = [];
  const original = console.log;
  console.log = (line?: unknown) => {
    logs.push(String(line));
  };
  setProviderFetch(async (input) => {
    const url = String(input);
    seen.push(url);
    if (url.includes("groq.com")) return new Response("slow", { status: 429 });
    return new Response(
      JSON.stringify({ choices: [{ message: { content: "from-openrouter" } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
  try {
    assert.deepEqual(configuredProviders(), ["groq", "openrouter"]);
    const text = await completeChat({
      tier: "light",
      messages: [{ role: "user", content: "hi" }],
    });
    assert.equal(text, "from-openrouter");
    assert.equal(seen.length, 2);
    assert.ok(
      logs.some(
        (line) => line.includes('"provider":"openrouter"') && line.includes('"ok":true'),
      ),
    );
  } finally {
    console.log = original;
    setProviderFetch(null);
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("a 400 from one provider falls through to the next", async () => {
  process.env.GROQ_API_KEY = "test-groq";
  process.env.OPENROUTER_API_KEY = "test-openrouter";
  const { completeChat, setProviderFetch } = await import("../src/lib/providers");
  setProviderFetch(async (input) => {
    const url = String(input);
    if (url.includes("groq.com")) return new Response("bad", { status: 400 });
    return new Response(
      JSON.stringify({ choices: [{ message: { content: "recovered" } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
  try {
    const text = await completeChat({
      tier: "strong",
      json: true,
      messages: [{ role: "user", content: "hi" }],
    });
    assert.equal(text, "recovered");
  } finally {
    setProviderFetch(null);
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("token router goes first with its free model and falls back on error", async () => {
  process.env.TOKENROUTER_API_KEY = "test-tokenrouter";
  process.env.OPENROUTER_API_KEY = "test-openrouter";
  const { completeChat, configuredProviders, setProviderFetch } = await import(
    "../src/lib/providers"
  );
  const calls: { url: string; model: string; auth: string; maxTokens?: number }[] = [];
  const timeouts: number[] = [];
  const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
  AbortSignal.timeout = (ms: number) => {
    timeouts.push(ms);
    return originalTimeout(ms);
  };
  let tokenRouterMode: "ok" | "429" | "empty" = "ok";
  setProviderFetch(async (input, init) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body || "{}")) as {
      model?: string;
      max_tokens?: number;
    };
    const headers = (init?.headers || {}) as Record<string, string>;
    calls.push({
      url,
      model: body.model || "",
      auth: headers.Authorization || "",
      maxTokens: body.max_tokens,
    });
    if (url.includes("tokenrouter.com")) {
      if (tokenRouterMode === "429") return new Response("busy", { status: 429 });
      if (tokenRouterMode === "empty") {
        return new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    const content = url.includes("tokenrouter.com") ? "from-tokenrouter" : "from-openrouter";
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  try {
    assert.deepEqual(configuredProviders(), ["tokenrouter", "openrouter"]);
    const first = await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }] });
    assert.equal(first, "from-tokenrouter");
    assert.equal(calls[0].url, "https://api.tokenrouter.com/v1/chat/completions");
    assert.equal(calls[0].model, "deepseek/deepseek-v4.1-flash-1017-free");
    assert.equal(calls[0].auth, "Bearer test-tokenrouter");
    assert.equal(calls[0].maxTokens, 1200);
    assert.equal(timeouts[0], 45000);

    process.env.TOKENROUTER_LIGHT_MODEL = "moonshotai/kimi-k3";
    calls.length = 0;
    timeouts.length = 0;
    await completeChat({ tier: "light", messages: [{ role: "user", content: "hi" }] });
    assert.equal(calls[0].model, "moonshotai/kimi-k3");
    assert.equal(calls[0].maxTokens, 1200);
    assert.equal(timeouts[0], 45000);

    tokenRouterMode = "429";
    calls.length = 0;
    timeouts.length = 0;
    const fallback = await completeChat({
      tier: "strong",
      messages: [{ role: "user", content: "hi" }],
    });
    assert.equal(fallback, "from-openrouter");
    assert.equal(calls.length, 2);
    assert.equal(calls[1].maxTokens, 700);
    assert.deepEqual(timeouts, [45000, 20000]);

    // The 429 just cooled Token Router down (tried last for a minute); this step checks the
    // empty-reply fallback, so start it from the normal order.
    (await import("../src/lib/providers")).resetProviderCooldown();
    tokenRouterMode = "empty";
    calls.length = 0;
    timeouts.length = 0;
    const emptyFallback = await completeChat({
      tier: "strong",
      messages: [{ role: "user", content: "hi" }],
    });
    assert.equal(emptyFallback, "from-openrouter");
    assert.equal(calls.length, 2);
    assert.deepEqual(timeouts, [45000, 20000]);
  } finally {
    AbortSignal.timeout = originalTimeout;
    setProviderFetch(null);
    delete process.env.TOKENROUTER_API_KEY;
    delete process.env.TOKENROUTER_LIGHT_MODEL;
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("generic LLM_* env vars work and fall back to OpenRouter on error", async () => {
  process.env.LLM_API_KEY = "test-llm-key";
  process.env.LLM_BASE_URL = "https://api.tokenrouter.com/v1";
  process.env.LLM_MODEL = "deepseek/deepseek-v4.1-flash-1017-free";
  process.env.OPENROUTER_API_KEY = "test-openrouter";
  const { completeChat, configuredProviders, setProviderFetch } = await import(
    "../src/lib/providers"
  );
  const calls: { url: string; model: string; maxTokens?: number }[] = [];
  let failLlm = false;
  setProviderFetch(async (input, init) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body || "{}")) as {
      model?: string;
      max_tokens?: number;
    };
    calls.push({ url, model: body.model || "", maxTokens: body.max_tokens });
    if (failLlm && url.includes("tokenrouter.com")) {
      return new Response("down", { status: 503 });
    }
    const content = url.includes("tokenrouter.com") ? "from-llm" : "from-openrouter";
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  try {
    assert.deepEqual(configuredProviders(), ["llm", "openrouter"]);
    const ok = await completeChat({ tier: "strong", messages: [{ role: "user", content: "hi" }] });
    assert.equal(ok, "from-llm");
    assert.equal(calls[0].url, "https://api.tokenrouter.com/v1/chat/completions");
    assert.equal(calls[0].model, "deepseek/deepseek-v4.1-flash-1017-free");
    assert.equal(calls[0].maxTokens, 1200);

    failLlm = true;
    calls.length = 0;
    const recovered = await completeChat({
      tier: "strong",
      messages: [{ role: "user", content: "hi" }],
    });
    assert.equal(recovered, "from-openrouter");
    assert.equal(calls.length, 2);
  } finally {
    setProviderFetch(null);
    delete process.env.LLM_API_KEY;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_MODEL;
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("weak vector hits and invented prices are dropped", async () => {
  const { lexicalChunkScore, vectorHitScore, hybridRetrieve } = await import(
    "../src/lib/rag/retrieve"
  );
  const { validateGrounded } = await import("../src/lib/answers");
  const { shopOrigins } = await import("../src/lib/security");
  assert.equal(vectorHitScore(0.1), null);
  assert.equal(vectorHitScore(0.4), 0.4);
  assert.ok(lexicalChunkScore("Canada", "We ship to Canada from the studio.") > 0);
  const hits = await hybridRetrieve({
    shopId: "local-shop",
    question: "Canada",
    keyword: [],
    localChunks: [
      {
        id: "c1",
        shop_id: "local-shop",
        page_id: "p1",
        url: "https://sample.example/shipping",
        title: "Shipping",
        content: "We ship to Canada from the studio.",
        token_estimate: 8,
      },
    ],
  });
  assert.equal(hits.length, 1);
  const chunk = {
    page_id: "p1",
    url: "https://sample.example/shipping",
    title: "Shipping",
    content: "We ship to Canada from the studio.",
  };
  assert.equal(
    validateGrounded(
      {
        unknown: false,
        answer: "We ship to Canada for $24.",
        citations: [{ page_id: "p1", quote: "We ship to Canada" }],
      },
      [chunk],
    ),
    null,
  );
  const grounded = validateGrounded(
    {
      unknown: false,
      answer: "We ship to Canada from the studio.",
      citations: [{ page_id: "p1", quote: "We ship to Canada" }],
    },
    [chunk],
  );
  assert.ok(grounded);
  const origins = shopOrigins({
    site_url: "https://shop.example/path",
    allowed_domains: ["blog.example"],
  });
  assert.ok(origins.has("https://shop.example"));
  assert.ok(origins.has("https://blog.example"));
});

test("crawl skips excluded paths and a webhook body is signed", async () => {
  const { urlExcluded } = await import("../src/lib/crawl/discover");
  const { signWebhook } = await import("../src/lib/hooks");
  const { createChatbot, shopByApiKey, updateShop } = await import("../src/lib/store");
  const { hash } = await import("../src/lib/security");
  assert.equal(urlExcluded("https://shop.example/blogs/post", ["/blogs"]), true);
  assert.equal(urlExcluded("https://shop.example/pages/about", ["/blogs"]), false);
  assert.equal(urlExcluded("https://shop.example/", ["/"]), false);
  const body = JSON.stringify({ event: "lead.created" });
  const digest = signWebhook("secret", body);
  assert.equal(digest, signWebhook("secret", body));
  assert.notEqual(digest, signWebhook("other", body));

  const id = randomUUID();
  const token = `wlc_${id.replace(/-/g, "")}`;
  const row = shop({
    id,
    slug: `key-${id.slice(0, 8)}`,
    name: "Keyed",
    api_key_hash: hash(token),
  });
  await createChatbot(row, []);
  const found = await shopByApiKey(token);
  assert.equal(found?.id, id);
  await updateShop(id, { api_key_hash: null });
  assert.equal(await shopByApiKey(token), null);
});

test("embeddings that are not 1536 dimensions are dropped", async () => {
  const { fitEmbedding } = await import("../src/lib/providers");
  assert.equal(fitEmbedding([1, 2, 3]), null);
  assert.equal(fitEmbedding(new Array(1536).fill(0.1))?.length, 1536);
});

test("billing signatures reject a missing or wrong secret", async () => {
  const billing = await import("../src/lib/billing");
  const body = JSON.stringify({ meta: { event_name: "order_created" } });
  process.env.LEMON_SQUEEZY_WEBHOOK_SECRET = "lemon-secret";
  const good = createHmac("sha256", "lemon-secret").update(body).digest("hex");
  assert.equal(billing.verifyLemonSignature(body, good), true);
  assert.equal(billing.verifyLemonSignature(body, "00"), false);
  assert.equal(billing.verifyLemonSignature(body, null), false);

  process.env.PADDLE_WEBHOOK_SECRET = "paddle-secret";
  const ts = "1700000000";
  const h1 = createHmac("sha256", "paddle-secret").update(`${ts}:${body}`).digest("hex");
  assert.equal(billing.verifyPaddleSignature(body, `ts=${ts};h1=${h1}`), true);
  assert.equal(billing.verifyPaddleSignature(body, `ts=${ts};h1=dead`), false);

  process.env.POLAR_WEBHOOK_SECRET = "polar-secret";
  const id = "msg_1";
  const digest = createHmac("sha256", "polar-secret")
    .update(`${id}.${ts}.${body}`)
    .digest("base64");
  const headers = new Headers({
    "webhook-id": id,
    "webhook-timestamp": ts,
    "webhook-signature": `v1,${digest}`,
  });
  assert.equal(billing.verifyPolarSignature(body, headers), true);
  headers.set("webhook-signature", "v1,bm8=");
  assert.equal(billing.verifyPolarSignature(body, headers), false);
});

test("health and usage cron stay safe without secrets", async () => {
  const { GET: health } = await import("../src/app/api/health/route");
  const { GET: usageCron } = await import("../src/app/api/cron/usage/route");
  const live = await health();
  const payload = (await live.json()) as { ok: boolean; providers: string[] };
  assert.equal(payload.ok, true);
  assert.deepEqual(payload.providers, []);
  delete process.env.CRON_SECRET;
  const denied = await usageCron(new Request("http://localhost/api/cron/usage"));
  assert.equal(denied.status, 401);
  process.env.CRON_SECRET = "cron-test";
  const allowed = await usageCron(
    new Request("http://localhost/api/cron/usage", {
      headers: { authorization: "Bearer cron-test" },
    }),
  );
  assert.equal(allowed.status, 200);
});

test("create, crawl, chat, miss, lead, book, and hit the draft cap", async () => {
  const { extractReadable } = await import("../src/lib/crawl/extract");
  const { answerQuestion } = await import("../src/lib/answers");
  const { createChatbot, getLeads, consumeMessage, saveLead } = await import("../src/lib/store");
  const { addService, addSlot, createBooking } = await import("../src/lib/booking");
  const { unansweredQuestions, saveConversationMessages, createConversation } =
    await import("../src/lib/feature-store");

  const html = `<html><head><title>Shipping</title></head><body><main><h1>Shipping</h1><p>We ship across the United Kingdom and to Canada.</p></main></body></html>`;
  const extracted = extractReadable(html, "https://sample.example/shipping");
  assert.match(extracted.text, /Canada/);

  const id = randomUUID();
  const row = shop({
    id,
    slug: `flow-${id.slice(0, 8)}`,
    name: "Sample",
    site_url: "https://sample.example",
  });
  const page: SourcePage = {
    id: randomUUID(),
    shop_id: id,
    url: "https://sample.example/shipping",
    title: extracted.title || "Shipping",
    text: extracted.text,
    fetched_at: new Date().toISOString(),
  };
  await createChatbot(row, [page]);

  const known = await answerQuestion(row, [page], "Do you ship to Canada?");
  assert.equal(known.unknown, false);
  assert.match(known.content, /Canada/);

  const missed = await answerQuestion(
    row,
    [page],
    "What is the atomic weight of unobtanium?",
  );
  assert.equal(missed.unknown, true);
  const conversation = await createConversation(
    id,
    "What is the atomic weight of unobtanium?",
  );
  await saveConversationMessages([
    {
      id: randomUUID(),
      shop_id: id,
      role: "user",
      content: "What is the atomic weight of unobtanium?",
      created_at: new Date().toISOString(),
      conversation_id: conversation.id,
      unknown: true,
    },
  ]);
  const misses = await unansweredQuestions(id);
  assert.ok(misses.some((item) => /unobtanium/.test(item.content)));

  await saveLead({
    id: randomUUID(),
    shop_id: id,
    email: "buyer@example.com",
    phone: "+15555550100",
    note: "Wants a gift wrap",
    kind: "email",
    created_at: new Date().toISOString(),
    notification_status: "unconfigured",
  });
  const leads = await getLeads(id);
  assert.equal(leads.length, 1);

  const service = await addService({ shopId: id, name: "Gift wrap", durationMin: 15 });
  const starts = new Date(Date.now() + 86400000).toISOString();
  const slot = await addSlot({ shopId: id, serviceId: service.id, startsAt: starts });
  const booking = await createBooking({
    shopId: id,
    slotId: slot.id,
    email: "buyer@example.com",
    name: "Avery",
  });
  assert.equal(booking.shop_id, id);

  let allowed = true;
  for (let i = 0; i < 200; i++) allowed = await consumeMessage({ id, owner_id: null, plan: "draft" });
  assert.equal(allowed, true);
  assert.equal(await consumeMessage({ id, owner_id: null, plan: "draft" }), false);
});
