import assert from "node:assert/strict";
import { test } from "node:test";
import { emailDraft, emailQuestion } from "../src/lib/email-draft";

test("the customer's question is kept; quotes and signatures are dropped", () => {
  const raw = "Hi there,\nDo you ship to Canada?\n\nThanks\n--\nAnna\n\nOn Mon, Shop wrote:\n> Hello";
  assert.equal(emailQuestion(raw), "Hi there,\nDo you ship to Canada?\n\nThanks");
  assert.equal(emailQuestion("Sent from my iPhone"), "");
  assert.ok(emailQuestion("x".repeat(5000)).length <= 1500);
});

test("drafts only grounded answers, laid out as an email", () => {
  assert.equal(
    emailDraft({ content: "Yes, we ship to Canada in 5 to 7 days.", unknown: false }, "Mae Shop"),
    "Hi,\n\nThanks for getting in touch. Yes, we ship to Canada in 5 to 7 days.\n\nBest wishes,\nMae Shop",
  );
  assert.equal(emailDraft({ content: "I don't know.", unknown: true }, "Mae Shop"), null);
});
