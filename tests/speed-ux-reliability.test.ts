import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { answerQuestion, isReturnActionRequest } from "../src/lib/answers";
import { resetOpsAlertThrottle, sendOpsAlert } from "../src/lib/log";
import { demoPages, demoShop } from "../src/lib/demo";

test("vercel.json pins functions to dub1 next to Supabase eu-west-1", () => {
  const cfg = JSON.parse(
    readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"),
  ) as { regions?: string[] };
  assert.deepEqual(cfg.regions, ["dub1"]);
});

test("return/exchange action detector opens return form without hijacking policy questions", async () => {
  assert.equal(isReturnActionRequest("I want to return my order"), true);
  assert.equal(isReturnActionRequest("How do I start a return for an item?"), true);
  assert.equal(isReturnActionRequest("I'd like to exchange my order"), true);
  assert.equal(isReturnActionRequest("What is your return policy?"), false);
  assert.equal(isReturnActionRequest("Can I return opened coffee?"), false);
  assert.equal(isReturnActionRequest("How many days do I have to return?"), false);

  const actionReply = await answerQuestion(
    demoShop,
    demoPages,
    "I want to return my order",
    { searchOnly: true },
  );
  assert.equal(actionReply.prompt, "return");
  assert.equal(actionReply.ask_contact, true);
  assert.equal(actionReply.unknown, false);

  const policyReply = await answerQuestion(
    demoShop,
    demoPages,
    "What is your return policy?",
    { searchOnly: true },
  );
  assert.notEqual(policyReply.prompt, "return");
  assert.match(policyReply.content, /30 days|unopened/i);
});

test("ops alert webhook sends Slack/Discord payload and throttles repeated alerts", async () => {
  const prev = process.env.OPS_ALERT_WEBHOOK_URL;
  process.env.OPS_ALERT_WEBHOOK_URL = "https://hooks.example.test/services/ops";
  resetOpsAlertThrottle();
  const sent: Array<{ url: string; body: { text: string; content: string } }> = [];
  const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: String(input),
      body: JSON.parse(String(init?.body || "{}")),
    });
    return new Response("ok", { status: 200 });
  }) as typeof fetch;

  try {
    const first = await sendOpsAlert("llm_down", "Providers failed", { tier: "strong" }, fakeFetch);
    const second = await sendOpsAlert("llm_down", "Providers failed again", undefined, fakeFetch);
    assert.equal(first, true);
    assert.equal(second, false, "Second identical alert within 10m should be throttled");
    assert.equal(sent.length, 1);
    assert.match(sent[0].body.text, /\[Welcly Alert\] Providers failed \(tier=strong\)/);
    assert.equal(sent[0].body.content, sent[0].body.text);
  } finally {
    resetOpsAlertThrottle();
    if (prev === undefined) delete process.env.OPS_ALERT_WEBHOOK_URL;
    else process.env.OPS_ALERT_WEBHOOK_URL = prev;
  }
});
