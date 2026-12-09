import { test } from "node:test";
import assert from "node:assert/strict";
import { badgeSvg, badgeText } from "../src/lib/badge";

const report = (made_up: number, total = 26) => ({
  ran_at: "2026-12-05T00:00:00Z",
  total,
  known_total: 16,
  known_passed: 12,
  unknown_total: 10,
  unknown_passed: 10,
  made_up,
});

test("badge shows numbers only when nothing was made up and enough was checked", () => {
  assert.equal(badgeText(report(0)), "Checked: 22 of 26 right, 0 made up");
  assert.equal(badgeText(report(1)), "Answers only from this shop's own pages");
  assert.equal(badgeText(report(0, 4)), "Answers only from this shop's own pages");
  assert.equal(badgeText(undefined), "Answers only from this shop's own pages");
});

test("badge SVG escapes its text and names itself for screen readers", () => {
  const svg = badgeSvg('a <b> & "c"');
  assert.ok(svg.includes("a &lt;b&gt; &amp; &quot;c&quot;"));
  assert.ok(!svg.includes("<b>"));
  assert.ok(svg.includes('role="img"'));
});
