import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pdfText } from "../src/lib/pdf";

test("PDF text is read from every page", async () => {
  const bytes = new Uint8Array(readFileSync(new URL("./fixtures/price-list.pdf", import.meta.url)));
  const { pages, text } = await pdfText(bytes);
  assert.equal(pages, 2);
  assert.match(text, /Hand grinder: £39/);
  assert.match(text, /1kg bags at £28 each/);
});

test("something that is not a PDF is rejected", async () => {
  await assert.rejects(pdfText(new TextEncoder().encode("not a pdf at all")));
});
