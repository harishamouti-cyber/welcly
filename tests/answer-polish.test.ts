import test from "node:test";
import assert from "node:assert/strict";
import { localizeFallback, rerankByIntent, visitorLanguage, withTextFragment } from "../src/lib/answer-polish";

test("source links scroll to the quoted sentence", () => {
  assert.equal(
    withTextFragment("https://shop.test/shipping", "Delivery to Canada costs £12, and takes 7-10 days."),
    "https://shop.test/shipping#:~:text=Delivery%20to%20Canada%20costs%20%C2%A312%2C%20and%20takes%207%2D10",
  );
  assert.equal(withTextFragment("https://shop.test/a#top", "Delivery to Canada costs"), "https://shop.test/a#top");
  assert.equal(withTextFragment("welcly://knowledge/x", "Delivery to Canada costs"), "welcly://knowledge/x");
  assert.equal(withTextFragment("https://shop.test/", "Too short"), "https://shop.test/");
});

test("Urdu, Arabic and Hindi are told apart", () => {
  assert.equal(visitorLanguage("کیا آپ کینیڈا بھیجتے ہیں؟"), "Urdu");
  assert.equal(visitorLanguage("هل تشحنون إلى كندا؟"), "Arabic");
  assert.equal(visitorLanguage("क्या आप कनाडा भेजते हैं?"), "Hindi");
  assert.equal(visitorLanguage("Do you ship to Canada?"), null);
});

test("an English page answer to an Urdu question says so in Urdu; a decline is in Urdu", () => {
  const out = localizeFallback({ content: "We ship to Canada for £12." }, "Urdu");
  assert.match(out, /انگریزی/);
  assert.match(out, /We ship to Canada/);
  assert.match(localizeFallback({ content: "I don't know.", unknown: true }, "Urdu"), /ای میل/);
  // A reply already in Urdu (from the model) is left alone.
  assert.equal(localizeFallback({ content: "جی ہاں، ہم کینیڈا بھیجتے ہیں۔" }, "Urdu"), "جی ہاں، ہم کینیڈا بھیجتے ہیں۔");
});

test("a price question prefers the passage with a price", () => {
  const items = [
    { content: "Our grinder is hand made in Japan.", score: 0.8 },
    { content: "Hand grinder: £39.", score: 0.75 },
  ];
  assert.equal(rerankByIntent("How much is the grinder?", items)[0].content, "Hand grinder: £39.");
  assert.deepEqual(rerankByIntent("Tell me about the grinder", items), items);
});

test("relative page links get the sentence jump too; protocol-relative ones don't", () => {
  assert.match(withTextFragment("/demo-shop/shipping", "We ship across the United Kingdom"), /^\/demo-shop\/shipping#:~:text=We%20ship/);
  assert.equal(withTextFragment("//evil.test/x", "We ship across the United Kingdom"), "//evil.test/x");
});
