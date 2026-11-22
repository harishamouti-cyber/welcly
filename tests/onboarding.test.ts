import test from "node:test";
import assert from "node:assert/strict";
import { dueDay, onboardingEmail } from "../src/lib/onboarding";
import type { SetupStep } from "../src/lib/setup";

const DAY = 86400000;
const start = Date.parse("2026-11-01T09:00:00Z");

test("each welcome email is due once, inside its own window", () => {
  assert.equal(dueDay(new Date(start).toISOString(), "", start + 1000), 0);
  assert.equal(dueDay(new Date(start).toISOString(), "0", start + 1000), null);
  assert.equal(dueDay(new Date(start).toISOString(), "0", start + 1.2 * DAY), 1);
  assert.equal(dueDay(new Date(start).toISOString(), "0,1", start + 2.5 * DAY), null);
  assert.equal(dueDay(new Date(start).toISOString(), "0,1", start + 3.1 * DAY), 3);
  // A quiet account gets the day-7 note, not every email it missed.
  assert.equal(dueDay(new Date(start).toISOString(), "", start + 7.5 * DAY), 7);
  assert.equal(dueDay(new Date(start).toISOString(), "", start + 10 * DAY), null);
});

const shop = { name: "Northbank Coffee", slug: "northbank", bot_name: "Mae", site_url: "https://northbank.example" };
const step = (id: SetupStep["id"], done: boolean): SetupStep => ({ id, title: id, detail: `${id} detail`, done, href: `/x/${id}`, action: "go" });

test("day 1 is skipped when the chatbot is already live", () => {
  const live = [step("read", true), step("test", true), step("customize", true), step("install", true), step("claim", true)];
  assert.equal(onboardingEmail(1, shop, live, { messages: 0, leads: 0, missed: 0 }, "https://app.test"), null);
  const notLive = live.map((s) => (s.id === "install" ? { ...s, done: false } : s));
  assert.match(onboardingEmail(1, shop, notLive, { messages: 0, leads: 0, missed: 0 }, "https://app.test")!.text, /\/dashboard\/northbank\/embed/);
});

test("day 7 reports the real first-week numbers", () => {
  const steps = [step("install", true)];
  const mail = onboardingEmail(7, shop, steps, { messages: 12, leads: 1, missed: 3 }, "https://app.test")!;
  assert.match(mail.text, /12 questions answered, 1 visitor left an email, and 3 questions weren’t on your site/);
  assert.match(mail.text, /conversations/);
});
