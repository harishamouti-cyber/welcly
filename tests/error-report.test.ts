import test from "node:test";
import assert from "node:assert/strict";
import { cleanPath, envelope, errorKey, parseDsn, reportError, scrub } from "../src/lib/error-report";
import { resetOpsAlertThrottle } from "../src/lib/log";

test("no visitor emails, tokens or query strings leave in an error", () => {
  assert.equal(scrub("Failed for jo@shop.com with sk_live_abcdefghijklmnop"), "Failed for [email] with [token]");
  assert.equal(scrub("order 123456789012 failed"), "order [number] failed");
  assert.equal(cleanPath("/a/northbank?email=jo@shop.com#x"), "/a/northbank");
  assert.equal(cleanPath("https://welcly.com/dashboard/s?next=1"), "/dashboard/s");
});

test("a Sentry or GlitchTip DSN becomes their envelope address", () => {
  assert.deepEqual(parseDsn("https://abc123@o1.ingest.sentry.io/4509"), {
    endpoint: "https://o1.ingest.sentry.io/api/4509/envelope/",
    key: "abc123",
  });
  assert.deepEqual(parseDsn("https://k@app.glitchtip.com/77"), { endpoint: "https://app.glitchtip.com/api/77/envelope/", key: "k" });
  assert.equal(parseDsn("not a dsn"), null);
  assert.equal(parseDsn("http://k@insecure.example/1"), null);
  assert.equal(parseDsn(undefined), null);
});

test("the envelope is three JSON lines with the error inside", () => {
  const lines = envelope({ source: "browser", message: "boom", name: "TypeError", path: "/dashboard/x" }, "https://k@h/1").split("\n");
  assert.equal(lines.length, 3);
  assert.equal(JSON.parse(lines[1]).type, "event");
  const event = JSON.parse(lines[2]);
  assert.equal(event.exception.values[0].type, "TypeError");
  assert.equal(event.exception.values[0].value, "boom");
  assert.equal(event.platform, "javascript");
  assert.equal(JSON.parse(lines[0]).event_id, event.event_id);
});

test("one error goes to the alert and to the DSN, cleaned, and nothing is sent unconfigured", async () => {
  const keep = { hook: process.env.OPS_ALERT_WEBHOOK_URL, dsn: process.env.SENTRY_DSN, email: process.env.OPS_ALERT_EMAIL };
  const calls: Array<{ url: string; body: string }> = [];
  const fake = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body || "") });
    return new Response(null, { status: 200 });
  }) as typeof fetch;
  try {
    delete process.env.OPS_ALERT_EMAIL;
    delete process.env.OPS_ALERT_WEBHOOK_URL;
    delete process.env.SENTRY_DSN;
    resetOpsAlertThrottle();
    await reportError({ source: "server", message: "quiet" }, fake);
    assert.equal(calls.length, 0);

    process.env.OPS_ALERT_WEBHOOK_URL = "https://hooks.example/abc";
    process.env.SENTRY_DSN = "https://key1@errors.example/9";
    await reportError({ source: "server", message: "db down for a@b.co", path: "/dashboard/s?t=1", route: "render /dashboard/[slug]" }, fake);
    assert.equal(calls.length, 2);
    const hook = calls.find((c) => c.url.startsWith("https://hooks.example"))!;
    assert.match(hook.body, /Server error on render \/dashboard\/\[slug\]: db down for \[email\]/);
    const sentry = calls.find((c) => c.url.startsWith("https://errors.example/api/9/envelope/?sentry_key=key1"))!;
    assert.ok(sentry);
    assert.ok(!sentry.body.includes("a@b.co"));
    assert.ok(!sentry.body.includes("?t=1"));
    // The same error again within 10 minutes: no second alert (the dashboard still gets it).
    await reportError({ source: "server", message: "db down for a@b.co", path: "/dashboard/s", route: "render /dashboard/[slug]" }, fake);
    assert.equal(calls.filter((c) => c.url.startsWith("https://hooks.example")).length, 1);
  } finally {
    for (const [k, v] of [["OPS_ALERT_WEBHOOK_URL", keep.hook], ["SENTRY_DSN", keep.dsn], ["OPS_ALERT_EMAIL", keep.email]] as const)
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    resetOpsAlertThrottle();
  }
});

test("alert keys group the same error on the same page", () => {
  assert.equal(
    errorKey({ source: "browser", message: "x is undefined", path: "/a" }),
    errorKey({ source: "browser", message: "x is undefined", path: "/a" }),
  );
});

test("an ntfy topic gets the alert as plain text with a title", async () => {
  const { sendOpsAlert } = await import("../src/lib/log");
  const keep = process.env.OPS_ALERT_WEBHOOK_URL;
  let got: { body: string; headers: Record<string, string> } | null = null;
  const fake = (async (_url: string, init?: RequestInit) => {
    got = { body: String(init?.body), headers: init?.headers as Record<string, string> };
    return new Response(null, { status: 200 });
  }) as typeof fetch;
  try {
    process.env.OPS_ALERT_WEBHOOK_URL = "https://ntfy.sh/welcly-test-topic";
    resetOpsAlertThrottle();
    assert.equal(await sendOpsAlert("ntfy-test", "Database unreachable", undefined, fake), true);
    assert.equal(got!.body, "[Welcly Alert] Database unreachable");
    assert.equal(got!.headers.Title, "Welcly alert");
  } finally {
    if (keep === undefined) delete process.env.OPS_ALERT_WEBHOOK_URL;
    else process.env.OPS_ALERT_WEBHOOK_URL = keep;
    resetOpsAlertThrottle();
  }
});
