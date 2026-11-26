import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, qaFromCsv } from "../src/lib/csv";

test("CSV reader handles quotes, commas and line breaks inside fields", () => {
  const rows = parseCsv('question,answer\r\n"Do you ship, abroad?","Yes.\nTo Canada and the US."\n"Say ""hi""",Hello\n');
  assert.deepEqual(rows, [
    ["question", "answer"],
    ["Do you ship, abroad?", "Yes.\nTo Canada and the US."],
    ['Say "hi"', "Hello"],
  ]);
});

test("Q&A rows use the named columns when there is a header", () => {
  const pairs = qaFromCsv("Answer,Question\nNine to five,What are your hours?\n");
  assert.deepEqual(pairs, [{ question: "What are your hours?", answer: "Nine to five" }]);
});

test("without a header the first two columns are question and answer; blank rows are skipped", () => {
  const pairs = qaFromCsv("﻿Do you deliver?,Yes\n,\nOk?,\nParking?,Free after 6pm\n");
  assert.deepEqual(pairs.map((p) => p.question), ["Do you deliver?", "Parking?"]);
});

import { composeFallback } from "../src/lib/answers";

test("an owner's Q&A is answered with their written answer, not the question line", () => {
  const text = "Q: Do you roast decaf?\nA: Yes, a Swiss Water decaf every Thursday.";
  const out = composeFallback([{ content: "Q: Do you roast decaf?", title: "Do you roast decaf?", url: "welcly://knowledge/x" }], [], text);
  assert.equal(out, "Yes, a Swiss Water decaf every Thursday.");
});

test("a short heading line does not run into the answer", () => {
  const out = composeFallback([{ content: "Wholesale\nCafés can order 1kg bags at £28 each.", title: "price-list.pdf", url: "welcly://knowledge/y" }]);
  assert.equal(out, "Cafés can order 1kg bags at £28 each.");
});
