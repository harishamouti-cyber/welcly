import test from "node:test";
import assert from "node:assert/strict";
import { reservedTestHost } from "../src/lib/test-hosts";
import { hybridRetrieve } from "../src/lib/rag/retrieve";

test("test and sample domains are skipped by the daily refresh; real shops are not", () => {
  for (const u of ["https://stillroom.example", "https://shop.test/", "http://localhost:3000", "https://www.example.com", "not a url"])
    assert.equal(reservedTestHost(u), true, u);
  for (const u of ["https://www.allbirds.com", "https://northbank.coffee", "https://examples.shop", "https://myexample.com"])
    assert.equal(reservedTestHost(u), false, u);
});

test("a shop that only exists in memory never searches the database or pays for an embedding", async () => {
  const keyword = [{ page_id: "p1", url: "https://x.test/a", title: "A", content: "We ship to Canada.", score: 0.9 }];
  // Would throw if it reached the database with "grader-temp" as an id.
  const out = await hybridRetrieve({ shopId: "grader-temp", question: "Do you ship to Canada?", keyword });
  assert.deepEqual(out.map((r) => r.page_id), ["p1"]);
});
