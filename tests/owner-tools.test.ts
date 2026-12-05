import assert from "node:assert/strict";
import { test } from "node:test";
import { alertTarget, alertText, sendChatAlert } from "../src/lib/chat-alerts";
import { checkedBadge } from "../src/lib/types";

test("alerts only go to Slack or Discord webhook links", () => {
  assert.equal(alertTarget("https://hooks.slack.com/services/T0/B0/xyz"), "slack");
  assert.equal(alertTarget("https://discord.com/api/webhooks/1/abc"), "discord");
  assert.equal(alertTarget("http://hooks.slack.com/services/x"), null);
  assert.equal(alertTarget("https://evil.test/services/x"), null);
  assert.equal(alertTarget("https://hooks.slack.com.evil.test/services/x"), null);
  assert.equal(alertTarget("not a url"), null);
});

test("alert text for leads, bookings and missed questions only", () => {
  assert.equal(alertText("Mae Shop", "lead.created", { kind: "email", email: "a@b.co" }), "New lead on Mae Shop: a@b.co");
  assert.match(alertText("Mae Shop", "answer.missed", { question: "Do you ship to Peru?" })!, /couldn't answer: “Do you ship to Peru\?”/);
  assert.equal(alertText("Mae Shop", "answer.created", {}), null);
});

test("Slack gets {text}, Discord gets {content} with no pings", async () => {
  const sent: Array<{ url: string; body: Record<string, unknown> }> = [];
  const fake = (async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init.body)) });
    return new Response("ok");
  }) as unknown as typeof fetch;
  await sendChatAlert("https://hooks.slack.com/services/a", "hi", fake);
  await sendChatAlert("https://discord.com/api/webhooks/1/a", "@everyone hi", fake);
  await sendChatAlert("https://evil.test/x", "hi", fake);
  assert.deepEqual(sent[0].body, { text: "hi" });
  assert.deepEqual(sent[1].body, { content: "@everyone hi", allowed_mentions: { parse: [] } });
  assert.equal(sent.length, 2);
});

test("Checked badge only with enough tests and nothing made up", () => {
  const r = { ran_at: "", total: 10, known_total: 7, known_passed: 7, unknown_total: 3, unknown_passed: 2, made_up: 0 };
  assert.deepEqual(checkedBadge(r), { passed: 9, total: 10 });
  assert.equal(checkedBadge({ ...r, made_up: 1 }), null);
  assert.equal(checkedBadge({ ...r, total: 3 }), null);
  assert.equal(checkedBadge(undefined), null);
});

test("topQuestions groups wording and keeps the shopper's own casing", async () => {
  const { topQuestions } = await import("../src/lib/feature-store");
  const top = topQuestions(["Do you ship to Canada?", "do you ship to canada", "Hi", "Are dogs welcome?"]);
  assert.deepEqual(top[0], { question: "Do you ship to Canada?", count: 2 });
  assert.equal(top.length, 2);
});
