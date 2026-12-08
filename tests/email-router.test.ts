import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

import {
  configuredEmailProviders,
  emailConfigured,
  emailProviderOrder,
  parseEmailAddress,
  sendEmail,
} from "../src/lib/email";

function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  };
  try {
    const out = fn();
    if (out && typeof (out as Promise<void>).finally === "function") {
      return (out as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test("email router: Monday report prefers MailerSend, transactional prefers Brevo, with automatic failover", async () => {
  assert.deepEqual(parseEmailAddress("Welcly <hello@welcly.com>"), {
    email: "hello@welcly.com",
    name: "Welcly",
  });
  assert.deepEqual(parseEmailAddress("hello@welcly.com"), {
    email: "hello@welcly.com",
  });

  await withEnv(
    {
      EMAIL_FROM: "Welcly <hello@welcly.com>",
      BREVO_API_KEY: "xkeysib-test",
      MAILERSEND_API_KEY: "mlsn-test",
      RESEND_API_KEY: undefined,
    },
    async () => {
      assert.equal(emailConfigured(), true);
      assert.deepEqual(configuredEmailProviders(), ["brevo", "mailersend"]);
      assert.deepEqual(emailProviderOrder("monday_report"), ["mailersend", "brevo"]);
      assert.deepEqual(emailProviderOrder("transactional"), ["brevo", "mailersend"]);

      // 1. Monday report goes to MailerSend first.
      const calls: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
      const mockOk = (async (url: string | URL | Request, init?: RequestInit) => {
        calls.push({
          url: String(url),
          headers: (init?.headers || {}) as Record<string, string>,
          body: JSON.parse(String(init?.body || "{}")),
        });
        return new Response("{}", { status: 202 });
      }) as typeof fetch;

      const r1 = await sendEmail(
        {
          to: "owner@shop.example",
          replyTo: "support@welcly.com",
          subject: "Monday Gap Detective",
          text: "7 shoppers asked about mugs",
          html: "<p>7 shoppers asked about mugs</p>",
        },
        { kind: "monday_report", fetchImpl: mockOk },
      );
      assert.equal(r1.ok, true);
      assert.equal(r1.provider, "mailersend");
      assert.equal(calls[0].url, "https://api.mailersend.com/v1/email");
      assert.equal(calls[0].headers.Authorization, "Bearer mlsn-test");
      assert.deepEqual(calls[0].body.from, { email: "hello@welcly.com", name: "Welcly" });

      // 2. Daily transactional email goes to Brevo first.
      calls.length = 0;
      const r2 = await sendEmail(
        {
          to: "shopper@example.com",
          subject: "Your cart is saved",
          text: "Come back to finish your order",
          html: "<p>Come back</p>",
        },
        { kind: "transactional", fetchImpl: mockOk },
      );
      assert.equal(r2.ok, true);
      assert.equal(r2.provider, "brevo");
      assert.equal(calls[0].url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(calls[0].headers["api-key"], "xkeysib-test");
      assert.deepEqual(calls[0].body.sender, { email: "hello@welcly.com", name: "Welcly" });
      assert.equal(calls[0].body.textContent, "Come back to finish your order");

      // 3. Automatic failover: if Brevo returns 429 (300/day cap), automatically fails over to MailerSend.
      const tried: string[] = [];
      const mockFailover = (async (url: string | URL | Request) => {
        const s = String(url);
        tried.push(s);
        if (s.includes("brevo.com")) return new Response("rate limited", { status: 429 });
        return new Response("{}", { status: 202 });
      }) as typeof fetch;

      const r3 = await sendEmail(
        { to: "shopper@example.com", subject: "Back in stock", text: "In stock now" },
        { kind: "transactional", fetchImpl: mockFailover },
      );
      assert.equal(r3.ok, true);
      assert.equal(r3.provider, "mailersend");
      assert.deepEqual(tried, [
        "https://api.brevo.com/v3/smtp/email",
        "https://api.mailersend.com/v1/email",
      ]);
    },
  );
});
