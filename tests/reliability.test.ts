import assert from "node:assert/strict";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "OPENROUTER_API_KEY", "OPS_ALERT_WEBHOOK_URL", "OPS_ALERT_EMAIL", "WELCLY_DAILY_MODEL_CALLS_DRAFT", "WELCLY_DAILY_MODEL_CALLS_PRO", "WELCLY_DAILY_MODEL_CALLS_TOTAL"])
  delete process.env[key];

// #26 Abuse
test("messages with no words and the same message three times are spotted", async () => {
  const { hasNoWords, isRepeat, VISITOR_LIMITS, SHOP_BURST } = await import("../src/lib/abuse");
  assert.equal(hasNoWords("😀😀😀 !!!"), true);
  assert.equal(hasNoWords("???"), true);
  assert.equal(hasNoWords("ok"), false);
  assert.equal(hasNoWords("کیا"), false, "words in any script count");
  assert.equal(isRepeat("Hi there", ["hi there", "Hi  there"]), true);
  assert.equal(isRepeat("Are dogs welcome", ["are dogs welcome?", "Are dogs welcome?!"]), true, "punctuation does not make it new");
  assert.equal(isRepeat("Hi there", ["hello", "hi there"]), false);
  assert.equal(isRepeat("Hi there", ["hi there"]), false, "twice is fine");
  assert.deepEqual(VISITOR_LIMITS.map((l) => l.count), [8, 60, 150]);
  assert.equal(SHOP_BURST.count, 120);
});

test("a flood on one shop is refused after its per-minute limit", async () => {
  const { shopFlooded, SHOP_BURST } = await import("../src/lib/abuse");
  const shop = { id: `flood-${Date.now()}`, slug: "flood-test" };
  let refused = 0;
  for (let i = 0; i < SHOP_BURST.count + 5; i++) if (await shopFlooded(shop)) refused++;
  assert.equal(refused, 5);
});

// #27 Spending
test("each plan has its own daily AI cap, and the shop cap is checked before the total", async () => {
  const { dailyModelCap, dailyTotalCap, allowModelCall } = await import("../src/lib/spend");
  assert.equal(dailyModelCap({ plan: "draft" }), 60);
  assert.equal(dailyModelCap({ plan: "pro" }), 400);
  assert.equal(dailyModelCap({ plan: "growth" }), 1500, "Growth used to get Draft's 60");
  assert.equal(dailyModelCap({ plan: "scale" }), 5000);
  assert.equal(dailyModelCap({ plan: undefined }), 60);
  assert.equal(dailyTotalCap(), 20000);
  process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT = "3";
  const shop = { id: `cap-${Date.now()}`, plan: "draft" as const, slug: "cap-test" };
  const results = [];
  for (let i = 0; i < 5; i++) results.push(await allowModelCall(shop));
  assert.deepEqual(results, [true, true, true, false, false]);
  delete process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT;
});

// #25 Alerts
test("alerts go to the webhook and by email, once per 10 minutes per kind", async () => {
  const { sendOpsAlert, resetOpsAlertThrottle } = await import("../src/lib/log");
  resetOpsAlertThrottle();
  process.env.OPS_ALERT_WEBHOOK_URL = "https://hooks.example/abc";
  process.env.OPS_ALERT_EMAIL = "founder@example.com";
  process.env.RESEND_API_KEY = "re_test";
  process.env.EMAIL_FROM = "Welcly <alerts@example.com>";
  const calls: string[] = [];
  const fake = (async (url: string) => {
    calls.push(url);
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  try {
    assert.equal(await sendOpsAlert("db-down", "Database not reachable", undefined, fake), true);
    assert.deepEqual(calls.sort(), ["https://api.resend.com/emails", "https://hooks.example/abc"]);
    assert.equal(await sendOpsAlert("db-down", "again", undefined, fake), false, "throttled");
    delete process.env.OPS_ALERT_WEBHOOK_URL;
    delete process.env.OPS_ALERT_EMAIL;
    assert.equal(await sendOpsAlert("other", "nowhere to send", undefined, fake), false);
  } finally {
    for (const k of ["OPS_ALERT_WEBHOOK_URL", "OPS_ALERT_EMAIL", "RESEND_API_KEY", "EMAIL_FROM"]) delete process.env[k];
    resetOpsAlertThrottle();
  }
});

test("a person's mistake is not an alert; a real breakage is, without emails in it", async () => {
  const { failure } = await import("../src/lib/security");
  const { resetOpsAlertThrottle } = await import("../src/lib/log");
  resetOpsAlertThrottle();
  const logs: string[] = [];
  const orig = console.log;
  console.log = (line: string) => logs.push(String(line));
  try {
    await failure(new Error("Please use a website page, rather than a file.")).json();
    const res = failure(new Error("connect ECONNREFUSED while saving ana@example.com"));
    assert.equal(res.status, 503);
    await new Promise((r) => setTimeout(r, 50));
  } finally {
    console.log = orig;
  }
  const alerts = logs.filter((l) => l.includes('"event":"alert"'));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0], /ECONNREFUSED/);
  assert.doesNotMatch(alerts[0], /ana@example\.com/);
});

test("health checks: database, answers from pages, and the AI model (degraded, not down)", async () => {
  const { runHealthChecks } = await import("../src/lib/health");
  const r = await runHealthChecks();
  const byName = Object.fromEntries(r.checks.map((c) => [c.name, c]));
  assert.equal(byName["Database"].ok, true);
  assert.equal(byName["New chatbots"].ok, true);
  assert.equal(byName["Answers from pages"].ok, true);
  assert.equal(byName["AI model"].ok, false, "no provider in tests");
  assert.equal(r.ok, true, "page-text answers still work, so the service is up");
});

// #28 Data deletion and export
test("erasure matches the exact email and the same phone written any way", async () => {
  const { likeLiteral, samePhone, phoneDigits } = await import("../src/lib/privacy");
  assert.equal(likeLiteral("a_b%c@x.com"), "a\\_b\\%c@x.com", "_ and % are not wildcards");
  assert.equal(phoneDigits("+44 (0) 7700-900111"), "4407700900111");
  assert.equal(samePhone("+44 7700 900111", "07700900111"), true);
  assert.equal(samePhone("447700900111", "+44 7700 900111"), true);
  assert.equal(samePhone("+44 7700 900111", "+44 7700 900112"), false);
  assert.equal(samePhone("123", "123"), false, "too short to be a phone number");
});

test("erasure and export do nothing harmful without a database, and refuse an empty request", async () => {
  const { eraseVisitor, purgeOlderThan, exportExtras } = await import("../src/lib/privacy");
  await assert.rejects(eraseVisitor("s", {}), /email or a phone/);
  assert.deepEqual(await eraseVisitor("s", { email: "a@b.co" }), { conversations: 0, messages: 0, leads: 0, bookings: 0 });
  assert.equal(await purgeOlderThan("s", new Date().toISOString()), 0);
  assert.deepEqual(await exportExtras("s"), { messages: [], bookings: [], answer_tests: [] });
});
