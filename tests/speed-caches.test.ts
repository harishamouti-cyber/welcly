import test from "node:test";
import assert from "node:assert/strict";
import { retrieve } from "../src/lib/answers";
import { findConflicts } from "../src/lib/conflicts";
import { recentResults } from "../src/lib/recent";
import type { SourcePage } from "../src/lib/types";

const page = (id: string, title: string, text: string): SourcePage => ({
  id,
  shop_id: "s",
  url: `https://x.test/${id}`,
  title,
  text,
  fetched_at: "",
});

test("an edited page is searched with its new text, never the cached copy", () => {
  const before = [
    page("p1", "Delivery", "Delivery to Canada takes 5 to 7 days."),
  ];
  assert.match(
    retrieve("How long is delivery to Canada?", before)[0].text,
    /5 to 7 days/,
  );
  // Same page id, new text: the cached index must be rebuilt.
  const after = [
    page("p1", "Delivery", "Delivery to Canada takes 10 to 14 days."),
  ];
  assert.match(
    retrieve("How long is delivery to Canada?", after)[0].text,
    /10 to 14 days/,
  );
  // A word only the new text uses is in the site's vocabulary straight away.
  const added = [
    page(
      "p1",
      "Delivery",
      "Delivery to Canada takes 10 to 14 days. We also ship to Iceland.",
    ),
  ];
  assert.match(
    retrieve("Do you ship to Iceland?", added)[0]?.text || "",
    /Iceland/,
  );
});

test("an edited page changes the disagreeing-pages check at once", () => {
  const a = page("a", "Returns", "Returns are accepted within 30 days.");
  assert.equal(
    findConflicts([a, page("b", "FAQ", "Returns are accepted within 14 days.")])
      .length,
    1,
  );
  assert.equal(
    findConflicts([a, page("b", "FAQ", "Returns are accepted within 30 days.")])
      .length,
    0,
  );
});

test("recent results are shared, expire, and a failure is not remembered", async () => {
  const memo = recentResults<number>(50);
  let runs = 0;
  const make = async () => ++runs;
  assert.equal(await memo.get("x", make), 1);
  assert.equal(
    await memo.get("x", make),
    1,
    "second ask within the window reuses the result",
  );
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(await memo.get("x", make), 2, "after the window it runs again");

  let fails = 0;
  const flaky = async () => {
    fails++;
    throw new Error("site down");
  };
  await assert.rejects(memo.get("y", flaky));
  await new Promise((r) => setImmediate(r));
  await assert.rejects(memo.get("y", flaky));
  assert.equal(fails, 2, "a failed check is tried again, not remembered");
});
